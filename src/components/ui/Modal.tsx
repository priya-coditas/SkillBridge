import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Button } from '.'

/** Uses the native dialog, so focus stays inside and Escape closes it. */
export function Modal({ title, wide, canClose = () => true, onClose, children }: { title: string; wide?: boolean; canClose?: () => boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  const tryClose = () => { if (canClose()) ref.current?.close() }
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose} onCancel={(e) => { e.preventDefault(); tryClose() }} onClick={(e) => { if (e.target === ref.current) tryClose() }}
      className={`modal m-auto w-[calc(100%-2rem)] rounded-2xl border border-line bg-surface text-ink ${wide ? 'max-w-4xl' : 'max-w-md'}`}>
      <div className="flex max-h-[90vh] flex-col p-4 sm:p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h3 id={id} className="min-w-0 break-words font-semibold">{title}</h3>
          <button type="button" onClick={tryClose} aria-label="Close" className="rounded-lg p-1 hover:bg-raised"><X className="size-5" /></button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Confirm({ title, action, onConfirm, onClose, children }: { title: string; action: string; onConfirm: () => void; onClose: () => void; children: ReactNode }) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="text-sm text-muted">{children}</div>
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="danger" onClick={() => { onConfirm(); onClose() }}>{action}</Button>
      </div>
    </Modal>
  )
}
