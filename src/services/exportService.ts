// Makes the resume files in the browser. The PDF and Word writers are large, so they load only when used.
import type { Content } from 'pdfmake/interfaces'
import { splitLabel, type Block } from './resumeFormat'

export type Format = 'pdf' | 'docx' | 'txt' | 'md'
export const FORMATS: { id: Format; label: string; hint: string }[] = [
  { id: 'pdf', label: 'PDF', hint: 'For most applications' },
  { id: 'docx', label: 'Word', hint: 'To keep editing, or if a site asks for DOCX' },
  { id: 'txt', label: 'Text', hint: 'To paste into application forms' },
  { id: 'md', label: 'Markdown', hint: 'For GitHub or a website' },
]

/** Characters the PDF font (Roboto) cannot draw, such as Hindi or Chinese letters and emoji. */
export const unsupported = (text: string) =>
  [...new Set(text.match(/[^\s\u0020-\u017F\u0192\u01A0\u01A1\u01AF\u01B0\u01FA-\u01FF\u0218-\u021B\u0300\u0301\u0303\u0309\u0323\u02C6\u02C7\u02D8-\u02DD\u0384-\u038A\u038C\u038E-\u03A1\u03A3-\u03CE\u0400-\u0486\u0488-\u0513\u1E80-\u1E85\u1E9E\u1EA0-\u1EF9\u2000-\u200B\u2010\u2011\u2013-\u2015\u2017-\u201E\u2020-\u2022\u2025-\u2027\u2030\u2032\u2033\u2039\u203A\u20A6-\u20AC\u20B1\u20B9\u20BA\u20BD\u2116\u2122\u2202\u2206\u2211\u2212\u221A\u221E\u2248\u2260\u2264\u2265\u25CF\uFB01-\uFB04\uFEFF]/gu) ?? [])]

interface PdfLook {
  font: 'Roboto' | 'Times' | 'Helvetica'
  color: string // name, headings and lines under them
  line: string
  centred?: boolean
  size: { name: number; heading: number; body: number }
  margin: [side: number, top: number]
  gap: number // 1 is the normal space between lines and sections
}
export type PdfStyle = 'plain' | 'classic' | 'modern' | 'compact'
// Every style is one column of real text in reading order, with no tables, text boxes or pictures, so an ATS reads them all the same way.
const LOOKS: Record<PdfStyle, PdfLook> = {
  plain: { font: 'Roboto', color: '#000000', line: '#888888', size: { name: 19, heading: 12, body: 10.5 }, margin: [48, 44], gap: 1 },
  classic: { font: 'Times', color: '#000000', line: '#000000', centred: true, size: { name: 22, heading: 13, body: 11.5 }, margin: [54, 48], gap: 1.1 },
  modern: { font: 'Helvetica', color: '#1e4fa3', line: '#1e4fa3', size: { name: 23, heading: 12.5, body: 10 }, margin: [50, 46], gap: 1.25 },
  compact: { font: 'Roboto', color: '#000000', line: '#bbbbbb', size: { name: 16, heading: 10.5, body: 9.5 }, margin: [40, 34], gap: 0.6 },
}
export const PDF_STYLES: { value: PdfStyle; label: string; hint: string }[] = [
  { value: 'plain', label: 'Plain', hint: 'Simple and black and white.' },
  { value: 'classic', label: 'Classic', hint: 'Serif font with a centred name. Suits formal roles.' },
  { value: 'modern', label: 'Modern', hint: 'Blue name and headings, with more space.' },
  { value: 'compact', label: 'Compact', hint: 'Smaller text and margins, to fit more on a page.' },
]

/** True when a style's own font lacks a character in the text, such as ₹, so the PDF is made in Roboto instead. */
export const usesOtherFont = (style: PdfStyle, text: string) =>
  LOOKS[style].font !== 'Roboto' && /[^\s\u0020-\u007E\u00A0-\u00FF\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2013\u2014\u2018-\u201A\u201C-\u201E\u2020-\u2022\u2026\u2030\u2039\u203A\u20AC\u2122]/u.test(text)

export async function toPdf(blocks: Block[], title: string, style: PdfStyle = 'plain'): Promise<Blob> {
  const { color, line, centred, size, margin: [side, top], gap, ...look } = LOOKS[style]
  const font = usesOtherFont(style, blocks.map((b) => b.text).join(' ')) ? 'Roboto' : look.font
  const [{ default: pdfMake }, { default: fonts }] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')])
  pdfMake.addVirtualFileSystem(fonts)
  if (font === 'Times') pdfMake.addFontContainer((await import('pdfmake/build/standard-fonts/Times')).default)
  if (font === 'Helvetica') pdfMake.addFontContainer((await import('pdfmake/build/standard-fonts/Helvetica')).default)
  const alignment = centred ? 'center' : 'left'
  const width = 595 - 2 * side // A4
  const content: Content[] = blocks.map(({ kind, text }): Content => {
    if (kind === 'name') return { text, fontSize: size.name, bold: true, color, alignment, margin: [0, 0, 0, 3 * gap] }
    if (kind === 'contact') return { text, color: '#333333', alignment, margin: [0, 0, 0, gap] }
    if (kind === 'heading') return { headlineLevel: 1, stack: [{ text, fontSize: size.heading, bold: true, color }, { canvas: [{ type: 'line', x1: 0, y1: 2, x2: width, y2: 2, lineWidth: 0.6, lineColor: line }] }], margin: [0, 11 * gap, 0, 5 * gap] }
    if (kind === 'bullet') return { ul: [text], margin: [0, 0, 0, 2 * gap] }
    const [label, rest] = splitLabel(text)
    return { text: label ? [{ text: label, bold: true }, rest] : text, margin: [0, 0, 0, 3 * gap] }
  })
  const pdf = pdfMake.createPdf({
    info: { title }, pageSize: 'A4', pageMargins: [side, top, side, top], content, defaultStyle: { font, fontSize: size.body, lineHeight: 1.2 },
    // Never leave a heading alone at the foot of a page.
    pageBreakBefore: (node, next) => node.headlineLevel === 1 && next.getFollowingNodesOnPage().length === 0,
  })
  return pdf.getBlob()
}

async function toDocx(blocks: Block[], title: string): Promise<Blob> {
  const { BorderStyle, Document, HeadingLevel, Packer, Paragraph, TextRun } = await import('docx')
  const children = blocks.map(({ kind, text }) => {
    if (kind === 'name') return new Paragraph({ heading: HeadingLevel.TITLE, spacing: { after: 60 }, children: [new TextRun({ text, bold: true, size: 38, color: '000000' })] })
    if (kind === 'contact') return new Paragraph({ spacing: { after: 20 }, children: [new TextRun({ text, color: '333333' })] })
    if (kind === 'heading') return new Paragraph({ heading: HeadingLevel.HEADING_1, keepNext: true, spacing: { before: 220, after: 100 }, border: { bottom: { style: BorderStyle.SINGLE, size: 5, color: '888888', space: 1 } }, children: [new TextRun({ text, bold: true, size: 24, color: '000000' })] })
    if (kind === 'bullet') return new Paragraph({ text, bullet: { level: 0 }, spacing: { after: 40 } })
    const [label, rest] = splitLabel(text)
    return new Paragraph({ spacing: { after: 60 }, children: [...(label ? [new TextRun({ text: label, bold: true })] : []), new TextRun(rest)] })
  })
  const doc = new Document({
    title, creator: '',
    styles: { default: { document: { run: { font: 'Calibri', size: 21 } } } },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 880, bottom: 880, left: 960, right: 960 } } }, children }],
  })
  return Packer.toBlob(doc)
}

const join = (blocks: Block[], line: (b: Block) => string) => `${blocks.map((b, i) => (b.kind === 'heading' && i ? '\n' : '') + line(b)).join('\n')}\n`

export const toText = (blocks: Block[]) => join(blocks, (b) => (b.kind === 'bullet' ? `- ${b.text}` : b.text))

const toMarkdown = (blocks: Block[]) => join(blocks, (block) => {
  const { kind, text } = block
  // Without a blank line, text after a list would join its last point.
  const gap = blocks[blocks.indexOf(block) - 1]?.kind === 'bullet' ? '\n' : ''
  const safe = text.replace(/([\\`*_<>[\]])/g, '\\$1')
  if (kind === 'name') return `# ${safe}\n`
  if (kind === 'heading') return `## ${safe}\n`
  if (kind === 'bullet') return `- ${safe}`
  return `${gap}${safe}  ` // two spaces keep the line break
})

export function saveFile(blob: Blob, fileName: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}

export async function downloadResume(format: Format, blocks: Block[], name: string, style: PdfStyle) {
  const blob = format === 'pdf' ? await toPdf(blocks, name, style)
    : format === 'docx' ? await toDocx(blocks, name)
      : new Blob([format === 'txt' ? toText(blocks) : toMarkdown(blocks)], { type: 'text/plain;charset=utf-8' })
  saveFile(blob, `${name}.${format}`)
}
