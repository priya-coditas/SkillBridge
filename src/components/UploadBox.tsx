import { motion } from 'framer-motion'
import { FileUp, ScanText } from 'lucide-react'
import { useState } from 'react'
import { readDocument } from '../services/documentReader'
import { Button, Card } from './ui'

/** Drop, choose or paste a document. */
export default function UploadBox({ title, note, pasteLabel, action, onText }: { title: string; note?: string; pasteLabel: string; action: string; onText: (text: string, file?: File) => void }) {
  const [text, setText] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)

  const upload = async (file?: File) => {
    if (!file) return
    setBusy(true)
    setStatus(`Reading ${file.name}…`)
    try {
      const content = await readDocument(file)
      if (!content.trim()) throw new Error('No text found. A scanned or image-only file cannot be read; paste the text instead.')
      onText(content, file)
      setStatus('')
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not read that file.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card title={title}>
      {note && <p className="mb-3 text-sm text-muted">{note}</p>}
      <div className="@container"><div className="grid gap-4 @3xl:grid-cols-2">
      <label
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); if (!busy) upload(e.dataTransfer.files[0]) }}
        className={`group relative flex cursor-pointer flex-col overflow-hidden items-center justify-center gap-2 rounded-xl border-2 border-dashed min-h-44 p-6 text-center text-sm transition-colors hover:border-accent hover:bg-accent/5 focus-within:border-accent ${dragging ? 'border-accent bg-accent/10' : 'border-line'}`}>
        {busy && <span aria-hidden className="scan" />}
        <motion.span animate={dragging ? { y: -8, scale: 1.25 } : { y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 15 }}>
          {busy ? <ScanText className="size-8 text-accent" /> : <FileUp className="size-8 text-accent transition group-hover:-translate-y-1" />}
        </motion.span>
        <span className="font-semibold">{dragging ? 'Let go to add it' : 'Drop a file here or click to choose'}</span>
        <span className="text-muted">PDF, DOCX or TXT, up to 5 MB</span>
        <input type="file" accept=".pdf,.docx,.txt,.md" className="sr-only" disabled={busy} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = '' }} />
      </label>
      <div className="flex flex-col items-start">
      <label className="flex w-full flex-1 flex-col text-sm font-semibold">{pasteLabel}
        <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} className="mt-1 w-full flex-1 rounded-xl border border-line bg-raised p-3 font-normal" />
      </label>
      <Button className="mt-3" disabled={!text.trim() || busy} onClick={() => onText(text)}>{action}</Button>
      </div>
      </div></div>
      <p aria-live="polite" className="mt-2 text-sm">{status}</p>
    </Card>
  )
}
