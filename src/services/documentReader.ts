// Reads a resume or job description entirely in the browser. Nothing is uploaded.
import { BODY, paragraphs, paragraphText, readXml, readZip } from './docxFile'

const MAX_BYTES = 5 * 1024 * 1024

/** Starts opening a PDF. Call `destroy()` on the result when finished with it. */
export async function openPdf(file: Blob) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')).default
  return pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
}

async function readPdf(file: File): Promise<string> {
  const task = await openPdf(file)
  try {
    const doc = await task.promise
    const pages: string[] = []
    for (let i = 1; i <= doc.numPages; i++) {
      const content = await (await doc.getPage(i)).getTextContent()
      pages.push(content.items.map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : '') : '')).join(''))
    }
    return pages.join('\n')
  } finally {
    await task.destroy()
  }
}

async function readDocx(file: File): Promise<string> {
  const body = readZip(await file.arrayBuffer()).find((e) => e.name === BODY)
  if (!body) throw new Error('Could not find any text in this Word file.')
  return paragraphs(await readXml(body)).map(paragraphText).join('\n')
}

export async function readDocument(file: File): Promise<string> {
  if (file.size > MAX_BYTES) throw new Error('File is larger than 5 MB.')
  const name = file.name.toLowerCase()
  if (name.endsWith('.pdf')) return readPdf(file)
  if (name.endsWith('.docx')) return readDocx(file)
  if (name.endsWith('.txt') || name.endsWith('.md')) return file.text()
  throw new Error('Use a PDF, DOCX or TXT file.')
}
