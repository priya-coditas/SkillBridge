import { ExternalLink } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { openPdf } from '../services/documentReader'

/** Draws every page of a PDF. Drawn here, not in a frame, because phones and some embedded browsers cannot show a PDF in a page. */
export default function PdfView({ file, label }: { file: Blob; label: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [pages, setPages] = useState(0)
  const [url, setUrl] = useState<string>()

  useEffect(() => {
    const made = URL.createObjectURL(new Blob([file], { type: 'application/pdf' }))
    setUrl(made)
    return () => URL.revokeObjectURL(made)
  }, [file])

  useEffect(() => {
    let stopped = false
    let close: (() => void) | undefined
    setState('loading')
    const draw = async () => {
      const task = await openPdf(file)
      close = () => void task.destroy()
      if (stopped) return close()
      const pdf = await task.promise
      const drawn: HTMLCanvasElement[] = []
      const width = Math.min((box.current?.clientWidth ?? 700) - 24, 820)
      for (let i = 1; i <= pdf.numPages && !stopped; i++) {
        const page = await pdf.getPage(i)
        const viewport = page.getViewport({ scale: (width / page.getViewport({ scale: 1 }).width) * Math.max(2, devicePixelRatio) })
        const canvas = document.createElement('canvas')
        canvas.width = viewport.width
        canvas.height = viewport.height
        canvas.className = 'mx-auto mb-3 block w-full max-w-[820px] bg-white shadow'
        canvas.setAttribute('role', 'img')
        canvas.setAttribute('aria-label', `${label}, page ${i} of ${pdf.numPages}`)
        await page.render({ canvas, viewport }).promise
        drawn.push(canvas)
      }
      if (stopped) return
      box.current?.replaceChildren(...drawn)
      setPages(pdf.numPages)
      setState('ready')
    }
    draw().catch(() => { if (!stopped) setState('failed') })
    return () => { stopped = true; close?.() }
  }, [file, label])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-2 flex flex-wrap justify-between gap-2 text-xs text-muted">
        <p role="status">{state === 'loading' ? 'Opening the PDF…' : state === 'failed' ? 'This PDF could not be shown here.' : `${pages} ${pages === 1 ? 'page' : 'pages'}`}</p>
        {url && <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline hover:text-ink">Open in a new tab<ExternalLink aria-hidden className="size-3" /></a>}
      </div>
      <div ref={box} tabIndex={0} role="region" aria-label={label} className="h-[58vh] min-h-0 overflow-y-auto rounded-xl border border-line bg-raised p-3" />
    </div>
  )
}
