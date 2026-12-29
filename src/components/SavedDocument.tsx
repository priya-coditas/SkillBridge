import { motion } from 'framer-motion'
import { Eye, FileText, Pencil, RefreshCw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { DocInfo, DocKind } from '../services/documentVault'
import { useNotSaving } from '../services/safeStorage'
import DocumentReview from './DocumentReview'
import { Button, Card } from './ui'
import { Confirm } from './ui/Modal'

const names = { resume: 'resume', jd: 'job description' }

/** The added resume or job description, with review, replace and delete. */
export default function SavedDocument({ kind, title, info, message, replacing, onReplace, onDelete, onEdit }: { kind: DocKind; title: string; info: DocInfo | null; message: string; replacing: boolean; onReplace: () => void; onDelete: () => void; onEdit?: (text: string) => void }) {
  const [open, setOpen] = useState<'review' | 'edit' | 'delete'>()
  const name = names[kind]
  const notSaving = useNotSaving()
  const added = info && new Date(info.addedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  return (
    <Card title={title}>
      <div className="flex flex-wrap items-center gap-3">
        <motion.span initial={{ rotate: -12, scale: 0.6 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }} className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent"><FileText className="size-6" /></motion.span>
        <div className="min-w-0 flex-1 basis-48">
          <p className="truncate font-semibold">{info?.name ?? `Saved ${name} results`}</p>
          <p className="text-xs text-muted">{info ? `Added ${added} · ${info.words.toLocaleString()} words${info.edited ? ' · edited' : ''}` : 'From an earlier visit'} · {notSaving ? 'not saved: this browser is not keeping data' : 'results are saved in this browser until you delete them'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={() => setOpen('review')}><Eye className="size-4" />{onEdit ? 'Review and download' : 'Review'}</Button>
          {onEdit && <Button variant="ghost" onClick={() => setOpen('edit')}><Pencil className="size-4" />Edit for ATS</Button>}
          <Button variant="ghost" aria-expanded={replacing} onClick={onReplace}><RefreshCw className="size-4" />{replacing ? 'Keep this one' : 'Add new'}</Button>
          <Button variant="ghost" className="text-bad" onClick={() => setOpen('delete')}><Trash2 className="size-4" />Delete</Button>
        </div>
      </div>
      <p role="status" className="text-sm">{message && <span className="mt-3 block">{message}</span>}</p>
      {(open === 'review' || open === 'edit') && <DocumentReview kind={kind} start={open} onEdit={onEdit} title={info?.name ?? `Your ${name}`} onClose={() => setOpen(undefined)} />}
      {open === 'delete' && (
        <Confirm title={`Delete this ${name}?`} action={`Delete ${name}`} onConfirm={onDelete} onClose={() => setOpen(undefined)}>
          {kind === 'resume'
            ? 'This removes the resume, its ATS score and your skills list, including skills you added by hand. Your job description, goal and learning progress stay.'
            : 'This removes the job description and its match results. Your resume and learning progress stay.'}
        </Confirm>
      )}
    </Card>
  )
}
