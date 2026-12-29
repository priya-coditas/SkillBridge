// Keeps the text of an added document so it can be reviewed. It lives in sessionStorage, so the browser
// drops it when the tab closes. If sessionStorage is blocked or full, the text is held in memory. The original file is held in memory only and is lost on reload.
export type DocKind = 'resume' | 'jd'
export interface DocInfo { name: string; addedAt: string; words: number; edited?: boolean }

const key = (kind: DocKind) => `la-doc-${kind}`
const files: Partial<Record<DocKind, File>> = {}
const texts: Partial<Record<DocKind, string>> = {} // only what sessionStorage would not take

const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length

function keepText(kind: DocKind, text: string) {
  dropText(kind) // never leave the previous document's text behind
  try {
    sessionStorage.setItem(key(kind), text)
  } catch {
    texts[kind] = text
  }
}

function dropText(kind: DocKind) {
  delete texts[kind]
  try { sessionStorage.removeItem(key(kind)) } catch { /* blocked, so nothing is stored there */ }
}

function readText(kind: DocKind): string | null {
  try { return texts[kind] ?? sessionStorage.getItem(key(kind)) } catch { return null }
}

export function keepDocument(kind: DocKind, text: string, file?: File): DocInfo {
  if (file) files[kind] = file
  else delete files[kind]
  keepText(kind, text)
  return { name: file?.name ?? 'Pasted text', addedAt: new Date().toISOString(), words: countWords(text) }
}

/** Saves edited text. The original file, if still in memory, is left as it was. */
export function keepEdit(kind: DocKind, text: string, info: DocInfo | null): DocInfo {
  keepText(kind, text)
  return { name: info?.name ?? 'Edited text', addedAt: info?.addedAt ?? new Date().toISOString(), words: countWords(text), edited: true }
}

export const readKept = (kind: DocKind) => ({ text: readText(kind), file: files[kind] })

export function dropDocument(kind: DocKind) {
  delete files[kind]
  dropText(kind)
}
