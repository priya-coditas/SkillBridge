import { Download } from 'lucide-react'
import { useState } from 'react'
import { downloadResume, FORMATS, PDF_STYLES, unsupported, usesOtherFont, type Format, type PdfStyle } from '../services/exportService'
import type { Block } from '../services/resumeFormat'
import { Button, Chips } from './ui'

/** Downloads the resume, with any edits, in each format. */
export default function DownloadBar({ blocks, name, style, onStyle }: { blocks: Block[]; name: string; style: PdfStyle; onStyle: (style: PdfStyle) => void }) {
  const [busy, setBusy] = useState<Format>()
  const [message, setMessage] = useState('')
  const text = blocks.map((b) => b.text).join(' ')
  const missing = unsupported(text)
  const save = async (format: Format) => {
    setBusy(format)
    setMessage('')
    try {
      await downloadResume(format, blocks, name, style)
      setMessage(`Downloaded ${name}.${format}.`)
    } catch {
      setMessage('That file could not be made. Try another format.')
    } finally {
      setBusy(undefined)
    }
  }
  return (
    <section aria-label="Download your resume" className="mt-3 border-t border-line pt-3">
      <div className="mb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm font-semibold">PDF style</span>
          <Chips label="PDF style" value={style} onChange={(next) => { setMessage(''); onStyle(next) }} options={PDF_STYLES} />
        </div>
        <p role="status" className="mt-1 text-xs text-muted">{PDF_STYLES.find((s) => s.value === style)?.hint}{usesOtherFont(style, text) && ' Your resume has characters this style’s font cannot show, so the PDF uses the Plain font.'}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm font-semibold">ATS version</span>
        {FORMATS.map((f) => <Button key={f.id} variant="ghost" title={f.hint} disabled={!!busy || !blocks.length} onClick={() => save(f.id)}><Download aria-hidden className="size-4" />{busy === f.id ? 'Making…' : f.label}</Button>)}
      </div>
      {missing.length > 0 && <p className="mt-1 text-xs text-warn">The PDF font cannot show these characters: {missing.slice(0, 8).join(' ')}. Download Word instead to keep them.</p>}
      <p role="status" className="mt-1 text-xs text-muted">{message || 'Includes your edits, in a clean one-column layout. The style applies to the PDF only. Your design, photo and tables are not carried over.'}</p>
    </section>
  )
}
