// Works out the structure of plain resume text, so it can be laid out again as a clean one-column document.
import { PHONE, VERBS } from './atsService'

export interface Block { kind: 'name' | 'contact' | 'heading' | 'bullet' | 'text'; text: string }

export const BULLET = /^\s*(?:[•▪◦●○■□‣⁃·➢➤✓✔\uE000-\uF8FF]\s*|[-*–—]\s+)/
const HEADING = /^(?:(?:professional |career |executive |profile )?summary|(?:professional |personal |career )?profile|(?:career )?objective|about(?: me)?|(?:work |professional |relevant )?experience|employment(?: history)?|work history|internships?|(?:personal |academic |key )?projects|education|academic background|qualifications|(?:technical |key |core )?skills(?: (?:&|and) [a-z]+)?|core competencies|certifications?|licen[cs]es(?: (?:&|and) certifications?)?|achievements|awards(?: (?:&|and) [a-z]+)?|honou?rs|languages|interests|hobbies|publications|volunteer(?:ing| experience)?|training|courses|references|contact|personal details|declaration|strengths|extracurricular activities)$/i
const CONTACT = /@|linkedin\.com|github\.com|https?:/i
const DATED = /\b(?:19|20)\d{2}\b/

const clean = (line: string) => line.replace(/^\s*#{1,6}\s+/, '').replace(/\*\*(.+?)\*\*/g, '$1').trim()
const bare = (line: string) => clean(line).replace(/^[^A-Za-z]+|[\s:_-]+$/g, '')

export const isSectionHeading = (line: string) => line.length < 60 && HEADING.test(bare(line))
const isCaps = (line: string) => line === line.toUpperCase() && /[A-Z]{4}/.test(line) && line.length <= 40 && !/[\d,|@]/.test(line) && line.split(/\s+/).length <= 5

/** `wrapped` is true for text read from a PDF, where a sentence is cut at the edge of the page. */
export function parseResume(text: string, wrapped: boolean): Block[] {
  const lines = text.replace(/\r/g, '').replace(/\u00AD/g, '').split('\n')
  const known = lines.filter(isSectionHeading)
  // Capitals mark a heading only if this resume writes its headings that way.
  const capsHeadings = known.length === 0 || known.filter((l) => isCaps(clean(l))).length > known.length / 2
  const sizes = lines.map((l) => l.trim().length).filter((n) => n > 20).sort((a, b) => a - b)
  const width = sizes[Math.floor(sizes.length * 0.9)] ?? 0

  const blocks: Block[] = []
  let inSection = false
  let before = '' // the line above, or empty after a blank line
  let lonely = false // a bullet mark on a line of its own
  for (const raw of lines) {
    if (!raw.trim()) { before = ''; continue }
    const marked = BULLET.test(raw)
    const line = clean(raw.replace(BULLET, ''))
    if (!line) { lonely = marked; continue }
    const last = blocks.at(-1)
    const add = (kind: Block['kind']) => { blocks.push({ kind, text: line }); before = raw.trim(); lonely = false }

    if (!blocks.length && line.length <= 60 && !/[@\d]/.test(line) && !isSectionHeading(line)) { add('name'); continue }
    if (!marked && !lonely && (isSectionHeading(line) || /^\s*#{1,6}\s/.test(raw) || (capsHeadings && blocks.length > 0 && isCaps(line)))) {
      blocks.push({ kind: 'heading', text: line.replace(/\s*:$/, '') })
      inSection = true
      before = ''
      lonely = false
      continue
    }
    if (marked || lonely) { add('bullet'); continue }
    if (!inSection && (CONTACT.test(line) || PHONE.test(line) || (blocks.length < 5 && line.length <= 60))) { add('contact'); continue }

    const flows = before && last && (last.kind === 'bullet' || last.kind === 'text')
    const cut = wrapped && before.length >= width * 0.8 && !/[.!?:;]$/.test(before) && !VERBS.test(line) && !(DATED.test(line) && line.length < 80)
    if (flows && ((/^[a-z(&]/.test(line) && before.length >= width * 0.6) || cut)) {
      last.text += ` ${line}`
      before = raw.trim()
      continue
    }
    // Word keeps bullet marks out of the text, so a sentence that opens with an action verb is taken as a point.
    const point = VERBS.test(line) || (last?.kind === 'bullet' && /^[A-Z][a-z]+ed\b/.test(line) && !DATED.test(line))
    add(inSection && line.length > 30 && point ? 'bullet' : 'text')
  }
  return blocks
}

/** Splits "Languages: Java, Go" so the label can be bold. */
export function splitLabel(text: string): [string, string] {
  const m = /^([A-Z][\w &/+-]{1,30}:)(\s+\S.*)$/.exec(text)
  return m ? [m[1], m[2]] : ['', text]
}
