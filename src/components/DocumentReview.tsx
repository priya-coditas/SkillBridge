import { useEffect, useMemo, useRef, useState } from 'react'
import { markSkills, skillName } from '../services/careerService'
import { readKept, type DocKind } from '../services/documentVault'
import { toPdf, type PdfStyle } from '../services/exportService'
import { parseResume, type Block } from '../services/resumeFormat'
import { templateKind } from '../services/templateService'
import { useCareerStore } from '../store/useCareerStore'
import { Chips } from './ui'
import { Modal } from './ui/Modal'
import DownloadBar from './DownloadBar'
import PdfView from './PdfView'
import ResumeEditor from './ResumeEditor'
import TemplatePanel from './TemplatePanel'

type View = 'original' | 'ats' | 'edit' | 'text'

/** The resume laid out again as an ATS friendly PDF. */
function AtsPdf({ blocks, name, style }: { blocks: Block[]; name: string; style: PdfStyle }) {
  const [file, setFile] = useState<Blob>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let stopped = false
    setFailed(false)
    toPdf(blocks, name, style).then((made) => { if (!stopped) setFile(made) }, () => { if (!stopped) setFailed(true) })
    return () => { stopped = true }
  }, [blocks, name, style])
  if (failed) return <p role="alert" className="text-sm text-bad">The PDF could not be made. You can still edit the text and download the other formats.</p>
  return file ? <PdfView file={file} label="ATS version of your resume" /> : <p role="status" className="h-[58vh] text-sm text-muted">Making the PDF…</p>
}

/** Shows a document as a PDF and as the text that was read, with skills highlighted. A resume can also be edited and downloaded. */
export default function DocumentReview({ kind, title, start, onEdit, onClose }: { kind: DocKind; title: string; start: 'review' | 'edit'; onEdit?: (text: string) => void; onClose: () => void }) {
  const [{ text, file }] = useState(() => readKept(kind))
  const { resumeDoc, profile } = useCareerStore()
  const pdf = file?.name.toLowerCase().endsWith('.pdf') ? file : undefined
  const [view, setView] = useState<View>(start === 'edit' ? 'edit' : pdf ? 'original' : onEdit ? 'ats' : 'text')
  const [draft, setDraft] = useState(text ?? '')
  const [style, setStyle] = useState<PdfStyle>('plain')
  const [active, setActive] = useState('')
  const body = useRef<HTMLDivElement>(null)
  const parts = useMemo(() => (draft ? markSkills(draft, kind === 'jd' ? 'job' : 'resume') : []), [draft, kind])
  const found = [...new Set(parts.flatMap((p) => p.skill ?? []))]
  const wrapped = !!resumeDoc?.name.toLowerCase().endsWith('.pdf')
  const blocks = useMemo(() => (onEdit ? parseResume(draft, wrapped) : []), [draft, wrapped, !onEdit])
  const name = `${(profile?.name || 'My').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'My'}-Resume-ATS`

  const jump = (skill: string) => {
    setActive(skill)
    body.current?.querySelector(`[data-skill="${skill}"]`)?.scrollIntoView({ block: 'center' })
  }
  const views: { value: View; label: string }[] = [
    ...(pdf ? [{ value: 'original' as const, label: 'Original PDF' }] : []),
    ...(onEdit ? [{ value: 'ats' as const, label: 'ATS version (PDF)' }, { value: 'edit' as const, label: 'Edit for ATS' }] : []),
    { value: 'text', label: 'Text we read' },
  ]

  return (
    <Modal wide title={title} canClose={() => draft === (text ?? '') || confirm('Close without saving your changes?')} onClose={onClose}>
      {text === null ? (
        <p className="text-sm text-muted">The text is no longer available. For your privacy it is only kept while this tab is open. Choose “Add new” and pick the file again to see it here.</p>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {views.length > 1 && <div className="mb-3"><Chips label="View" value={view} onChange={setView} options={views} /></div>}
          {view === 'edit' && onEdit ? <ResumeEditor saved={text} draft={draft} onChange={setDraft} onSave={() => { onEdit(draft); onClose() }} />
            : view === 'original' && pdf ? <PdfView file={pdf} label={`Original file: ${title}`} />
              : view === 'ats' ? (
                <>
                  {draft !== text && <p className="mb-2 text-sm text-warn">Showing changes you have not saved yet. Save them under “Edit for ATS”.</p>}
                  <p className="mb-2 text-sm text-muted">This is the one-column ATS layout. Change its look under “PDF style” below.{(templateKind(file?.name) || templateKind(resumeDoc?.name)) && ' To keep your own design, see “Keep my template” below.'}</p>
                  <AtsPdf blocks={blocks} name={name} style={style} />
                </>
              ) : (
                <>
                  <p className="mb-2 text-sm text-muted">{found.length ? 'Skills we found are highlighted. Choose one to jump to it.' : 'No known skills were found in this text.'} If text is missing or out of order here, other software may misread the file too.</p>
                  {found.length > 0 && (
                    <div role="group" aria-label="Jump to a skill" className="mb-3 flex max-h-24 shrink-0 flex-wrap gap-1.5 overflow-y-auto p-0.5">
                      {found.map((id) => <button key={id} type="button" aria-pressed={active === id} onClick={() => jump(id)} className={`rounded-full border px-2.5 py-0.5 text-xs transition-colors ${active === id ? 'border-accent bg-accent text-white dark:text-slate-950' : 'border-line hover:border-accent'}`}>{skillName(id)}</button>)}
                    </div>
                  )}
                  <div ref={body} tabIndex={0} role="region" aria-label="Document text" className="max-h-[52vh] min-h-40 overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-line bg-raised p-4 text-sm leading-relaxed">
                    {parts.map((p, i) => p.skill
                      ? <mark key={i} data-skill={p.skill} title={skillName(p.skill)} className={`rounded px-0.5 text-ink transition-colors ${active === p.skill ? 'bg-accent/50' : 'bg-accent/20'}`}>{p.text}</mark>
                      : p.text)}
                  </div>
                </>
              )}
          {onEdit && <TemplatePanel file={file} original={resumeDoc?.name} draft={draft} name={name} />}
          {onEdit && <DownloadBar blocks={blocks} name={name} style={style} onStyle={(next) => { setStyle(next); setView('ats') }} />}
        </div>
      )}
    </Modal>
  )
}
