import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import { useId, useState, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactNode } from 'react'

export function PageTitle({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="text-3xl font-bold tracking-tight">{title}</h2>
      <p className="mt-1 text-muted">{children}</p>
    </div>
  )
}

export function Card({ title, children, className = '' }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <motion.section initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.35, ease: 'easeOut' }} className={`panel min-w-0 rounded-2xl border border-line bg-surface p-4 sm:p-6 ${className}`}>
      {title && <h3 className="mb-4 text-lg font-bold tracking-tight">{title}</h3>}
      {children}
    </motion.section>
  )
}

type ButtonStyle = 'primary' | 'ghost' | 'danger'
const styles: Record<ButtonStyle, string> = { primary: 'cta-primary', ghost: 'cta-ghost', danger: 'cta-danger' }

export function Button({ variant = 'primary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonStyle }) {
  return <button type="button" {...props} className={`cta ${styles[variant]} ${className}`} />
}

/** A link that looks like a Button. `external` opens a new tab. */
export function LinkButton({ variant = 'primary', external, className = '', ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: ButtonStyle; external?: boolean }) {
  return <a {...(external && { target: '_blank', rel: 'noreferrer' })} {...props} className={`cta ${styles[variant]} ${className}`} />
}

export function Chips<T extends string>({ options, value, onChange, label }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  const id = useId()
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}
          className={`press relative rounded-full border px-3 py-1.5 text-sm ${o.value === value ? 'border-accent font-semibold' : 'border-line text-muted hover:border-accent hover:text-ink'}`}>
          {o.value === value && <motion.span aria-hidden layoutId={id} transition={{ type: 'spring', stiffness: 420, damping: 34 }} className="absolute inset-0 rounded-full bg-accent/15" />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  )
}

export function Slider({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <label className="block text-sm">
      <span className="flex justify-between"><span>{label}</span><strong>{value}</strong></span>
      <input type="range" className="w-full accent-(--accent)" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  )
}

export function Expandable({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded-xl border border-line bg-surface">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold">
        {title}
        <ChevronDown className={`size-4 shrink-0 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
            <div className="px-4 pb-4 text-sm text-muted">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
