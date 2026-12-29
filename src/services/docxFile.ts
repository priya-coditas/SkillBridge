// Reads and rewrites .docx files. A .docx is a zip file; the body text lives in word/document.xml.
export interface ZipEntry { name: string; flags: number; method: number; crc: number; size: number; data: Uint8Array<ArrayBuffer> }
export const BODY = 'word/document.xml'

const pipe = async (data: Uint8Array<ArrayBuffer>, through: ReadableWritablePair<Uint8Array<ArrayBuffer>, BufferSource>) =>
  new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(through)).arrayBuffer())

const INVALID = 'This is not a valid Word file. It may be damaged. Try saving it again as DOCX.'

/** Every file in the zip, still compressed. */
export function readZip(buffer: ArrayBuffer): ZipEntry[] {
  try {
    return zipEntries(buffer)
  } catch {
    throw new Error(INVALID) // cut short or damaged, so an offset points outside the file
  }
}

function zipEntries(buffer: ArrayBuffer): ZipEntry[] {
  const view = new DataView(buffer)
  let end = buffer.byteLength - 22
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--
  if (end < 0) throw new Error(INVALID)
  const entries: ZipEntry[] = []
  let at = view.getUint32(end + 16, true)
  for (let i = view.getUint16(end + 10, true); i > 0; i--) {
    const nameLength = view.getUint16(at + 28, true)
    const local = view.getUint32(at + 42, true)
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
    entries.push({
      name: new TextDecoder().decode(new Uint8Array(buffer, at + 46, nameLength)),
      flags: view.getUint16(at + 8, true), method: view.getUint16(at + 10, true), crc: view.getUint32(at + 16, true), size: view.getUint32(at + 24, true),
      data: new Uint8Array(buffer, start, view.getUint32(at + 20, true)),
    })
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true)
  }
  return entries
}

export async function readXml(entry: ZipEntry): Promise<Document> {
  const bytes = entry.method === 0 ? entry.data : await pipe(entry.data, new DecompressionStream('deflate-raw')).catch(() => { throw new Error(INVALID) })
  const doc = new DOMParser().parseFromString(new TextDecoder().decode(bytes), 'application/xml')
  if (doc.getElementsByTagName('parsererror').length) throw new Error(INVALID)
  return doc
}

function crc32(data: Uint8Array): number {
  let crc = ~0
  for (const byte of data) {
    crc ^= byte
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return ~crc >>> 0
}

export async function xmlEntry(name: string, doc: Document): Promise<ZipEntry> {
  const xml = new XMLSerializer().serializeToString(doc)
  const bytes = new TextEncoder().encode(xml.startsWith('<?xml') ? xml : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${xml}`)
  return { name, flags: 0, method: 8, crc: crc32(bytes), size: bytes.length, data: await pipe(bytes, new CompressionStream('deflate-raw')) }
}

export function writeZip(entries: ZipEntry[]): Blob {
  const files: Uint8Array<ArrayBuffer>[] = []
  const index: Uint8Array<ArrayBuffer>[] = []
  let offset = 0
  for (const e of entries) {
    const name = new TextEncoder().encode(e.name)
    // The fields both kinds of header share, from "version needed" to "extra length".
    const shared = (header: DataView, at: number) => {
      header.setUint16(at, 20, true)
      header.setUint16(at + 2, e.flags & ~8, true) // sizes are in the header, not after the data
      header.setUint16(at + 4, e.method, true)
      header.setUint16(at + 8, 0x21, true) // 1 January 1980, the earliest date a zip can hold
      header.setUint32(at + 10, e.crc, true)
      header.setUint32(at + 14, e.data.length, true)
      header.setUint32(at + 18, e.size, true)
      header.setUint16(at + 22, name.length, true)
    }
    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true)
    shared(local, 4)
    const central = new DataView(new ArrayBuffer(46))
    central.setUint32(0, 0x02014b50, true)
    central.setUint16(4, 20, true)
    shared(central, 6)
    central.setUint32(42, offset, true)
    files.push(new Uint8Array(local.buffer), name, e.data)
    index.push(new Uint8Array(central.buffer), name)
    offset += 30 + name.length + e.data.length
  }
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true)
  end.setUint16(8, entries.length, true)
  end.setUint16(10, entries.length, true)
  end.setUint32(12, index.reduce((sum, part) => sum + part.length, 0), true)
  end.setUint32(16, offset, true)
  return new Blob([...files, ...index, new Uint8Array(end.buffer)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })
}

/** The closest element of this name around a node. */
export function around(node: Element, name: string): Element | null {
  let up = node.parentElement
  while (up && up.nodeName !== name) up = up.parentElement
  return up
}

/** Word stores a text box twice, for new and old versions. The old copy is left out. */
export const paragraphs = (doc: Document) => [...doc.getElementsByTagName('w:p')].filter((p) => !around(p, 'mc:Fallback'))

/** The text, tabs and line breaks of one paragraph, without those of a text box inside it. */
export const pieces = (p: Element) => [...p.getElementsByTagName('*')].filter((n) =>
  (n.nodeName === 'w:t' || n.nodeName === 'w:tab' || n.nodeName === 'w:br') && n.parentNode?.nodeName === 'w:r' && around(n, 'w:p') === p)
export const pieceText = (n: Element) => (n.nodeName === 'w:t' ? (n.textContent ?? '').replace(/\n/g, ' ') : n.nodeName === 'w:tab' ? '\t' : ' ')
export const paragraphText = (p: Element) => pieces(p).map(pieceText).join('')
