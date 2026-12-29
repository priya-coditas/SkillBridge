// Puts edits back into the person's own file so its design stays as it was. Word files are edited in place.
// The text of a PDF cannot be changed safely, so for those this lists what to change in the original.
import { BODY, around, paragraphs, paragraphText, pieces, pieceText, readXml, readZip, writeZip, xmlEntry } from './docxFile'
import { openPdf, readDocument } from './documentReader'
import { BULLET, isSectionHeading } from './resumeFormat'

export interface Change { was: string; now: string }
export interface TemplateCheck {
  kind: 'docx' | 'pdf'
  changes: Change[]
  /** What the edits may have done to the design. */
  layout: string[]
  /** Parts of the design that an ATS may misread. */
  design: string[]
  /** The person's own Word file with the edits in it. */
  file?: Blob
}

/** The kind of template a file name points to, or null when there is no design to keep. */
export const templateKind = (name = '') => (/\.docx$/i.test(name) ? 'docx' : /\.pdf$/i.test(name) ? 'pdf' : null)

const wordsOf = (line: string) => line.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
const plain = (line: string) => line.replace(BULLET, '').replace(/\s+/g, ' ').trim()

/** Pairs each old line with the new line it became. A missing side means added or removed. */
function align(old: string[], next: string[]): { from?: number; to?: number }[] {
  const a = old.map((l) => new Set(wordsOf(l)))
  const b = next.map((l) => new Set(wordsOf(l)))
  const like = (i: number, j: number) => {
    if (old[i] === next[j]) return old[i].trim() ? 1.1 : 0.05
    if (!a[i].size || !b[j].size) return 0
    let same = 0
    for (const w of a[i]) if (b[j].has(w)) same++
    const score = (2 * same) / (a[i].size + b[j].size)
    return score >= 0.35 ? score : 0
  }
  const width = next.length + 1
  const best = new Float64Array((old.length + 1) * width)
  for (let i = old.length - 1; i >= 0; i--) {
    for (let j = next.length - 1; j >= 0; j--) {
      const score = like(i, j)
      best[i * width + j] = Math.max(best[(i + 1) * width + j], best[i * width + j + 1], score ? score + best[(i + 1) * width + j + 1] : 0)
    }
  }
  const pairs: { from?: number; to?: number }[] = []
  let gone: number[] = []
  let added: number[] = []
  const flush = () => {
    // As many lines out as in, at the same place: each was rewritten, as when a heading is renamed.
    const out = gone.filter((i) => old[i].trim())
    const into = added.filter((j) => next[j].trim())
    if (out.length === into.length) {
      pairs.push(...gone.filter((i) => !old[i].trim()).map((from) => ({ from })), ...out.map((from, k) => ({ from, to: into[k] })))
    } else pairs.push(...gone.map((from) => ({ from })), ...into.map((to) => ({ to })))
    gone = []
    added = []
  }
  let i = 0
  let j = 0
  while (i < old.length || j < next.length) {
    const here = best[i * width + j]
    const score = i < old.length && j < next.length ? like(i, j) : 0
    if (score && Math.abs(here - score - best[(i + 1) * width + j + 1]) < 1e-9) { flush(); pairs.push({ from: i++, to: j++ }) }
    else if (i < old.length && (j === next.length || here === best[(i + 1) * width + j])) gone.push(i++)
    else added.push(j++)
  }
  flush()
  return pairs
}

const setText = (t: Element, text: string) => {
  t.textContent = text
  t.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve')
}
const make = (near: Element, name: string) => near.ownerDocument.createElementNS(near.namespaceURI, name)

/** The font settings used for most of a paragraph. */
function mainFont(p: Element): Element | undefined {
  const main = pieces(p).filter((n) => n.nodeName === 'w:t' && !around(n, 'w:hyperlink')).sort((a, b) => b.textContent!.length - a.textContent!.length)[0]
  return [...(main?.parentElement?.children ?? [])].find((c) => c.nodeName === 'w:rPr')?.cloneNode(true) as Element | undefined
}

function makeRun(p: Element, text: string): Element {
  const run = make(p, 'w:r')
  const font = mainFont(p)
  if (font) run.append(font)
  const t = make(p, 'w:t')
  setText(t, text)
  run.append(t)
  return run
}

/** Changes only the characters that differ, so bold labels, links and tabs around them stay. */
function rewrite(p: Element, now: string) {
  const parts = pieces(p)
  const was = parts.map(pieceText).join('')
  let start = 0
  while (start < Math.min(was.length, now.length) && was[start] === now[start]) start++
  let tail = 0
  while (tail < Math.min(was.length, now.length) - start && was.at(-1 - tail) === now.at(-1 - tail)) tail++
  const stop = was.length - tail
  const insert = now.slice(start, now.length - tail)

  let at = 0
  const spans = parts.map((node) => { const from = at; at += pieceText(node).length; return { node, from, to: at } })
  const texts = spans.filter((s) => s.node.nodeName === 'w:t')
  const host = (stop > start ? texts.find((s) => s.from <= start && start < s.to) : undefined)
    ?? texts.find((s) => s.from < start && start <= s.to) ?? texts.find((s) => s.from <= start && start <= s.to)
  const link = host && start === was.length && around(host.node, 'w:hyperlink')
  for (const s of spans) {
    const from = Math.min(Math.max(start, s.from), s.to)
    const to = Math.max(Math.min(stop, s.to), from)
    const adds = s === host && !link ? insert : ''
    if (from === to && !adds) continue
    if (s.node.nodeName !== 'w:t') { s.node.remove(); continue }
    const text = pieceText(s.node)
    setText(s.node, text.slice(0, from - s.from) + adds + text.slice(to - s.from))
  }
  if (insert && link) link.after(makeRun(p, insert)) // text added after a link must not join it
  else if (insert && !host) {
    const next = spans.find((s) => s.from >= start)?.node.parentElement
    if (next?.parentElement === p) next.before(makeRun(p, insert))
    else p.append(makeRun(p, insert))
  }
  // The copy of a text box kept for old versions of Word would still hold the old words.
  const box = around(p, 'mc:AlternateContent')
  if (box) [...box.children].find((c) => c.nodeName === 'mc:Fallback')?.remove()
}

const isListed = (p: Element) => !!p.getElementsByTagName('w:numPr').length || /list|bullet/i.test(p.getElementsByTagName('w:pStyle')[0]?.getAttribute('w:val') ?? '')

/** A new paragraph that copies the style of `like`. */
function copyStyle(like: Element, text: string): Element {
  const p = make(like, 'w:p')
  const style = [...like.children].find((c) => c.nodeName === 'w:pPr')?.cloneNode(true) as Element | undefined
  if (style) {
    ;[...style.children].filter((c) => c.nodeName === 'w:sectPr' || c.nodeName === 'w:pPrChange').forEach((c) => c.remove())
    p.append(style)
  }
  const run = makeRun(like, text)
  p.append(run)
  return p
}

function removeParagraph(p: Element) {
  const cell = p.parentElement
  const needed = p.getElementsByTagName('w:sectPr').length || p.getElementsByTagName('w:drawing').length || p.getElementsByTagName('w:pict').length
    || (cell?.nodeName !== 'w:body' && [...(cell?.children ?? [])].filter((c) => c.nodeName === 'w:p').length === 1)
  if (needed) rewrite(p, '')
  else p.remove()
}

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const TWO_COLUMNS = 'Text sits in columns. An ATS may read straight across them and mix up the lines. Move the side column into the main one.'
const PICTURE = 'There is a picture or icon. An ATS cannot read it, so make sure nothing important is only in an image.'

async function editDocx(file: File, draft: string): Promise<TemplateCheck> {
  const entries = readZip(await file.arrayBuffer())
  const at = entries.findIndex((e) => e.name === BODY)
  const doc = await readXml(entries[at])
  const paras = paragraphs(doc)
  const old = paras.map(paragraphText)
  const next = draft.split('\n')
  const pairs = align(old, next)

  // Chosen before anything changes, so a new line copies the original style.
  const headings = paras.filter((_, i) => isSectionHeading(old[i]))
  const longest = (list: Element[]) => [...list].sort((a, b) => paragraphText(b).length - paragraphText(a).length)[0]
  const texts = paras.filter((p, i) => old[i].trim() && !headings.includes(p) && !isListed(p))
  // Ordinary text from inside a section, rather than a bold job title or the centred lines at the top.
  const ordinary = texts.filter((p) => !mainFont(p)?.getElementsByTagName('w:b').length)
  const inside = ordinary.filter((p) => headings.length > 0 && paras.indexOf(p) > paras.indexOf(headings[0]))
  const body = longest(inside) ?? longest(ordinary) ?? longest(texts) ?? longest(paras)
  const bullets = paras.filter((p, i) => isListed(p) || BULLET.test(old[i]))
  const styleFor = (line: string, after?: Element): Element => {
    if (isSectionHeading(line)) return headings[0] ?? body
    const near = after && paras.includes(after) && !headings.includes(after) && paragraphText(after).trim() ? after : undefined
    if (!BULLET.test(line)) return near ?? body
    return (near && bullets.includes(near) ? near : bullets[0]) ?? body
  }

  const changes: Change[] = []
  const inserted: string[] = []
  const gone: Element[] = []
  let last: Element | undefined
  for (const { from, to } of pairs) {
    if (from !== undefined) {
      last = paras[from]
      if (to === undefined) { gone.push(last); if (old[from].trim()) changes.push({ was: old[from], now: '' }) }
      else if (old[from] !== next[to]) { rewrite(last, next[to]); changes.push({ was: old[from], now: next[to] }) }
    } else if (to !== undefined && next[to].trim()) {
      const line = next[to]
      const like = styleFor(line, last)
      const mark = BULLET.exec(paragraphText(like))?.[0]
      const text = !BULLET.test(line) ? line : isListed(like) ? plain(line) : `${mark ?? '• '}${plain(line)}`
      const p = copyStyle(like, text)
      if (last) last.after(p)
      else paras[0].before(p)
      last = p
      inserted.push(line)
      changes.push({ was: '', now: line })
    }
  }
  gone.forEach(removeParagraph)

  // Read the result back: every line of the draft should be there.
  const result = new Set(paragraphs(doc).map((p) => plain(paragraphText(p))))
  const lost = next.map(plain).filter((l) => l && !result.has(l))
  const grown = wordsOf(draft).length - wordsOf(old.join('\n')).length
  const layout = [
    ...(lost.length ? [`${count(lost.length, 'line')} could not be placed in your template. Add by hand: “${lost.slice(0, 3).join('”, “')}”${lost.length > 3 ? ' and more' : ''}.`] : []),
    ...(inserted.length ? [`${count(inserted.length, 'new line copies', 'new lines copy')} the style of nearby text. In Word, check ${inserted.length === 1 ? 'its' : 'their'} font, spacing and position.`] : []),
    ...(grown >= 15 ? [`Your resume is ${grown} words longer. If it now runs onto another page, shorten older roles before you shrink the font.`] : []),
  ]

  const has = (name: string) => [...doc.getElementsByTagName(name)].some((n) => !around(n, 'mc:Fallback'))
  const edges = await Promise.all(entries.filter((e) => /^word\/(header|footer)\d*\.xml$/.test(e.name)).map(readXml))
  const design = [
    ...(has('w:tbl') ? ['The layout uses a table. Some ATS read cells in the wrong order. Use plain paragraphs, with tabs for dates.'] : []),
    ...(has('w:txbxContent') ? ['Some text is in a text box, which many ATS skip. Move it into the main page.'] : []),
    ...([...doc.getElementsByTagName('w:cols')].some((c) => Number(c.getAttribute('w:num') ?? 1) > 1) ? [TWO_COLUMNS] : []),
    ...(has('a:blip') || has('v:imagedata') ? [PICTURE] : []),
    ...(edges.some((d) => paragraphs(d).some((p) => /\p{L}/u.test(paragraphText(p)))) ? ['There is text in the page header or footer, which many ATS ignore. Keep your name and contact details in the main page.'] : []),
  ]
  // With nothing changed, hand back the file exactly as it came.
  if (!changes.length) return { kind: 'docx', changes, layout, design, file }
  entries[at] = await xmlEntry(BODY, doc)
  return { kind: 'docx', changes, layout, design, file: writeZip(entries) }
}

async function checkPdf(file: File, draft: string): Promise<TemplateCheck> {
  const old = (await readDocument(file)).split('\n')
  const next = draft.split('\n')
  const changes = align(old, next).flatMap(({ from, to }) => {
    const change = { was: from === undefined ? '' : old[from], now: to === undefined ? '' : next[to] }
    return change.was.trim() === change.now.trim() ? [] : [change]
  })
  const { OPS } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const task = await openPdf(file)
  let columns = false
  let picture = false
  try {
    const pdf = await task.promise
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n)
      const [left, , right] = page.view
      const rows = new Map<number, { x: number; end: number; text: string }[]>()
      for (const item of (await page.getTextContent()).items) {
        if (!('str' in item) || !item.str.trim()) continue
        const y = Math.round(item.transform[5] / 3)
        rows.set(y, [...(rows.get(y) ?? []), { x: item.transform[4], end: item.transform[4] + item.width, text: item.str }])
      }
      // Text that starts mid-page after a clear gap, on many lines, is a second column.
      let side = 0
      for (const row of rows.values()) {
        row.sort((a, b) => a.x - b.x)
        const starts = row.filter((r, i) => i === 0 || r.x - row[i - 1].end > 14)
        if (starts.some((r) => { const x = (r.x - left) / (right - left); return x > 0.3 && x < 0.68 && r.text.length >= 12 })) side++
      }
      columns ||= side >= 8 && side < rows.size
      const { fnArray } = await page.getOperatorList()
      picture ||= fnArray.some((op) => op === OPS.paintImageXObject || op === OPS.paintInlineImageXObject)
    }
  } finally {
    await task.destroy()
  }
  return { kind: 'pdf', changes, layout: [], design: [...(columns ? [TWO_COLUMNS] : []), ...(picture ? [PICTURE] : [])] }
}

export const checkTemplate = (file: File, draft: string) => (templateKind(file.name) === 'docx' ? editDocx(file, draft) : checkPdf(file, draft))
