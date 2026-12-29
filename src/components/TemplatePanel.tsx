import { FileText, Lightbulb } from 'lucide-react'
import { useEffect, useState } from 'react'
import { saveFile } from '../services/exportService'
import { checkTemplate, templateKind, type TemplateCheck } from '../services/templateService'
import { Button, Expandable } from './ui'

function Tips({ title, tips }: { title: string; tips: string[] }) {
  return tips.length > 0 && (
    <div className="mt-2 rounded-xl border border-warn p-3 text-sm">
      <p className="flex items-center gap-2 font-semibold"><Lightbulb aria-hidden className="size-4 shrink-0 text-warn" />{title}</p>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-muted">{tips.map((t) => <li key={t}>{t}</li>)}</ul>
    </div>
  )
}

/** Downloads the resume in the design it came in, or says why that is not possible and what to do instead. */
export default function TemplatePanel({ file, original, draft, name }: { file?: File; original?: string; draft: string; name: string }) {
  const [check, setCheck] = useState<TemplateCheck>()
  const [failed, setFailed] = useState(false)
  const [saved, setSaved] = useState(false)
  const kind = templateKind(file?.name)

  useEffect(() => {
    if (!file || !kind) return
    let stopped = false
    setCheck(undefined)
    setFailed(false)
    setSaved(false)
    const wait = setTimeout(() => checkTemplate(file, draft).then((c) => { if (!stopped) setCheck(c) }, () => { if (!stopped) setFailed(true) }), 400)
    return () => { stopped = true; clearTimeout(wait) }
  }, [file, kind, draft])

  // Nothing with a design was added, such as pasted text.
  if (!kind && !templateKind(original)) return null
  const edited = !!check?.changes.length
  return (
    <section aria-label="Keep your template" className="mt-3 border-t border-line pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm font-semibold">Keep my template</span>
        {kind === 'docx' && !failed && <Button disabled={!check?.file} onClick={() => { saveFile(check!.file!, `${name}-My-Template.docx`); setSaved(true) }}><FileText aria-hidden className="size-4" />Word, in my design</Button>}
        <p role="status" className="text-xs text-muted">
          {!kind ? '' : failed ? '' : !check ? 'Checking your template…' : saved ? `Downloaded ${name}-My-Template.docx.`
            : kind === 'docx' ? (edited ? 'Your own file with the edits put in. Fonts, colours and layout stay.' : 'No edits yet, so this is your file as it is.')
              : edited ? '' : 'No edits yet. Your original PDF already has your design, so you can use it as it is.'}
        </p>
      </div>
      {!kind && <Tips title="Your original file is no longer open" tips={['It is only kept until the page reloads. To keep your design, copy any edits you want, choose “Add new” and pick the file again.']} />}
      {failed && <Tips title="Your template could not be kept" tips={['Open the original file and make the changes there, or use a plain layout below.', 'If it came from another app, save it again as DOCX in Word or Google Docs, then add it here.']} />}
      {check && !failed && (
        <>
          {kind === 'pdf' && edited && <Tips title="These edits would break your PDF’s design" tips={[
            'To keep the design, add the Word (DOCX) version of this resume with “Add new”. Edits then go straight into it.',
            'No Word file? Make the changes listed below in the app you designed it in, then export a new PDF.',
            'Or use a plain layout below. It is easy for an ATS to read but does not have your design.',
          ]} />}
          <Tips title="Check your layout" tips={check.layout} />
          <Tips title="Parts of your template an ATS may misread" tips={check.design} />
          {edited && (
            <div className="mt-2">
              <Expandable title={`Your changes (${check.changes.length})`}>
                <ul className="space-y-3">
                  {check.changes.map((c, i) => (
                    <li key={i} className="break-words">
                      {c.was.trim() && <p><strong>{c.now.trim() ? 'Was: ' : 'Removed: '}</strong>{c.was}</p>}
                      {c.now.trim() && <p className="text-ink"><strong>{c.was.trim() ? 'Now: ' : 'Added: '}</strong>{c.now}</p>}
                    </li>
                  ))}
                </ul>
              </Expandable>
            </div>
          )}
        </>
      )}
    </section>
  )
}
