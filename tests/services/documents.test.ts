import { Document, Packer, Paragraph, TextRun } from 'docx'
import { describe, expect, it, vi } from 'vitest'
import { readDocument } from '../../src/services/documentReader'
import { dropDocument, keepDocument, keepEdit, readKept } from '../../src/services/documentVault'
import { readZip, writeZip } from '../../src/services/docxFile'
import { downloadResume } from '../../src/services/exportService'
import { parseResume } from '../../src/services/resumeFormat'
import { checkTemplate, templateKind } from '../../src/services/templateService'
import { RESUME } from '../fixtures'

/** A Word file made by the docx library, so reading is tested against files we did not write ourselves. */
async function wordFile(paragraphs: Paragraph[], name = 'resume.docx') {
  const buffer = await Packer.toArrayBuffer(new Document({ sections: [{ children: paragraphs }] }))
  return new File([buffer], name)
}
const lines = (...text: string[]) => wordFile(text.map((t) => new Paragraph(t)))

describe('readDocument', () => {
  it('reads text files', async () => {
    expect(await readDocument(new File(['Asha Rao'], 'CV.TXT'))).toBe('Asha Rao')
    expect(await readDocument(new File(['# Asha'], 'cv.md'))).toBe('# Asha')
  })

  it('reads Word files', async () => {
    expect(await readDocument(await lines('Asha Rao', 'Résumé & skills'))).toBe('Asha Rao\nRésumé & skills')
  })

  it('refuses other files, large files and damaged Word files', async () => {
    await expect(readDocument(new File(['x'], 'cv.png'))).rejects.toThrow('Use a PDF, DOCX or TXT file.')
    await expect(readDocument(new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'cv.txt'))).rejects.toThrow('larger than 5 MB')
    await expect(readDocument(new File(['not a zip, only some plain text'], 'cv.docx'))).rejects.toThrow('not a valid Word file')
  })

  it('says so when a Word file is cut short, garbled or not XML inside', async () => {
    const good = new Uint8Array(await (await lines('Asha Rao')).arrayBuffer())
    const invalid = async (data: BlobPart) => expect(readDocument(new File([data], 'cv.docx'))).rejects.toThrow('not a valid Word file')
    await invalid(good.slice(good.length >> 1)) // the index now points past the end
    const entries = readZip(good.buffer)
    const withBody = (change: Partial<(typeof entries)[number]>) => writeZip(entries.map((e) => (e.name === 'word/document.xml' ? { ...e, ...change } : e)))
    await invalid(await withBody({ data: new Uint8Array(40).fill(255), method: 8 }).arrayBuffer())
    await invalid(await withBody({ data: new TextEncoder().encode('<w:document><oops'), method: 0 }).arrayBuffer())
  })
})

it('writeZip keeps every file as it was', async () => {
  const entries = readZip(await (await lines('Asha')).arrayBuffer())
  const again = readZip(await writeZip(entries).arrayBuffer())
  const parts = (list: typeof entries) => list.map((e) => ({ name: e.name, crc: e.crc, size: e.size, data: [...e.data] }))
  expect(parts(again)).toEqual(parts(entries))
})

describe('checkTemplate for Word files', () => {
  const edit = async (file: File, draft: string) => {
    const result = await checkTemplate(file, draft)
    return { ...result, text: await readDocument(new File([result.file!], 'out.docx')) }
  }

  it('returns the same file when nothing changed', async () => {
    const file = await lines('Asha Rao', 'Skills')
    const result = await checkTemplate(file, 'Asha Rao\nSkills')
    expect(result.changes).toEqual([])
    expect(result.file).toBe(file)
  })

  it('puts changed, added and removed lines into the file', async () => {
    const file = await lines('Asha Rao', 'Experience', 'Built a dashboard for sales', 'An old line to remove', 'Skills', 'Python and Git')
    const draft = 'Asha Rao\nExperience\nBuilt a dashboard for 200 sales people\nSkills\nPython and Git\nDocker and Kafka too'
    const { text, changes } = await edit(file, draft)
    expect(text).toBe(draft)
    expect(changes).toEqual(expect.arrayContaining([
      { was: 'Built a dashboard for sales', now: 'Built a dashboard for 200 sales people' },
      { was: 'An old line to remove', now: '' },
      { was: '', now: 'Docker and Kafka too' },
    ]))
  })

  it('keeps bold text around an edit', async () => {
    const file = await wordFile([new Paragraph({ children: [new TextRun({ text: 'Languages:', bold: true }), new TextRun(' Python')] })])
    const { file: out } = await checkTemplate(file, 'Languages: Python, Go')
    const body = readZip(await out!.arrayBuffer()).find((e) => e.name === 'word/document.xml')!
    const xml = await new Response(new Blob([body.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()
    expect(xml).toMatch(/<w:b\/>.*?Languages:<\/w:t>/)
    expect(xml).toMatch(/> Python, Go<\/w:t>/)
  })
})

it('templateKind goes by the file name', () => {
  expect(['a.DOCX', 'a.pdf', 'a.txt', undefined].map(templateKind)).toEqual(['docx', 'pdf', null, null])
})

describe('downloadResume', () => {
  const blocks = parseResume(RESUME, false)
  const download = async (format: 'txt' | 'md' | 'docx') => {
    let saved: Blob | undefined
    let name = ''
    URL.createObjectURL = (blob) => { saved = blob as Blob; return 'blob:test' }
    URL.revokeObjectURL = () => {}
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { name = this.download })
    await downloadResume(format, blocks, 'Asha-Resume', 'plain')
    return { blob: saved!, name }
  }

  it('saves text', async () => {
    const { blob, name } = await download('txt')
    expect(name).toBe('Asha-Resume.txt')
    expect(await blob.text()).toContain('\nExperience\n')
  })

  it('saves Markdown', async () => {
    const text = await (await download('md')).blob.text()
    expect(text).toMatch(/^# Asha Rao\n/)
    expect(text).toContain('## Skills\n')
    expect(text).toContain('- Led the move to Docker')
  })

  it('saves a Word file that can be read back', async () => {
    const { blob, name } = await download('docx')
    const text = await readDocument(new File([blob], name))
    expect(text.split('\n')).toEqual(blocks.map((b) => b.text))
  })
})

describe('documentVault', () => {
  it('keeps the text for this tab and the file in memory', () => {
    const file = new File(['x'], 'cv.txt')
    expect(keepDocument('resume', 'one two  three', file)).toMatchObject({ name: 'cv.txt', words: 3 })
    expect(readKept('resume')).toEqual({ text: 'one two  three', file })
    expect(localStorage).toHaveLength(0)
  })

  it('keeps the name and date after an edit', () => {
    const info = { name: 'cv.pdf', addedAt: '2026-01-01', words: 1 }
    expect(keepEdit('resume', 'one two', info)).toEqual({ name: 'cv.pdf', addedAt: '2026-01-01', words: 2, edited: true })
  })

  it('drops everything on delete', () => {
    keepDocument('jd', 'text', new File(['x'], 'jd.txt'))
    dropDocument('jd')
    expect(readKept('jd')).toEqual({ text: null, file: undefined })
  })

  it('holds the text in memory when storage is full, and leaves no older text behind', () => {
    keepDocument('resume', 'old text')
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError') })
    keepDocument('resume', 'new text')
    expect(readKept('resume').text).toBe('new text')
    expect(sessionStorage).toHaveLength(0)
    full.mockRestore()
    keepDocument('resume', 'newest text')
    expect(readKept('resume').text).toBe('newest text')
    dropDocument('resume')
    expect(readKept('resume').text).toBeNull()
  })
})
