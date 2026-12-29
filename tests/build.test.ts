import { build } from 'vite'
import { expect, it } from 'vitest'

// Some servers do not send .mjs files as JavaScript. The PDF worker comes as one, and PDFs would then not open.
it('ships the PDF worker as a .js file, and no .mjs files', async () => {
  const result = await build({ logLevel: 'silent', build: { write: false } })
  const files = [result].flat().flatMap((r) => ('output' in r ? r.output.map((f) => f.fileName) : []))
  expect(files.filter((f) => f.endsWith('.mjs'))).toEqual([])
  expect(files.some((f) => /pdf\.worker.*\.js$/.test(f))).toBe(true)
}, 60_000)
