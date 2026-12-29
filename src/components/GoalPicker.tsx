import { Search, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import roles from '../data/roles.json'
import { findRoles } from '../services/pathService'
import { Button, Chips } from './ui'

/** Search and choose a goal. Once one is chosen, only that shows until you press Change. Pass `query` when the page also lists the matches itself. */
export default function GoalPicker({ value, onChange, query, onQuery, hasJob, hideRoles }: { value: string; onChange: (id: string) => void; query?: string; onQuery?: (text: string) => void; hasJob?: boolean; hideRoles?: boolean }) {
  const [own, setOwn] = useState('')
  const text = query ?? own
  const setText = onQuery ?? setOwn
  const found = findRoles(text)
  const options = [...(hasJob ? [{ value: 'jd', label: 'My job description' }] : []), ...(hideRoles ? [] : found.map((r) => ({ value: r.id, label: r.title })))]
  const [changing, setChanging] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const moveFocus = useRef(false)
  const chosen = value === 'jd' ? 'My job description' : roles.find((r) => r.id === value)?.title
  const closed = !!chosen && !changing
  // Opening and closing swaps the controls, so take the keyboard focus along.
  useEffect(() => {
    if (moveFocus.current) box.current?.querySelector<HTMLElement>(closed ? 'button' : 'input')?.focus()
    moveFocus.current = false
  }, [closed])
  const show = (open: boolean) => { moveFocus.current = true; setChanging(open); setText('') }

  if (closed) return (
    <div ref={box} className="flex flex-wrap items-center gap-3">
      <p className="font-semibold"><span className="sr-only">Target role: </span>{chosen}</p>
      <Button variant="ghost" aria-label="Change target role" onClick={() => show(true)}>Change</Button>
    </div>
  )
  return (
    <div ref={box}>
      <div className="relative mb-3 max-w-md">
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <input type="text" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setText('') }} aria-label="Search goals" placeholder="Search by role or skill, e.g. Docker" className="w-full rounded-xl border border-line bg-raised py-2 pl-9 pr-9 text-sm placeholder:text-muted" />
        {text && <button type="button" onClick={() => setText('')} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-ink"><X className="size-4" /></button>}
      </div>
      {options.length > 0 && <div className="max-h-52 overflow-y-auto rounded-xl border border-line p-3"><Chips label="Target role" value={value} onChange={(id) => { show(false); onChange(id) }} options={options} /></div>}
      <p role="status" className={text.trim() ? 'mt-2 text-xs text-muted' : 'sr-only'}>{text.trim() && (found.length ? `${found.length} ${found.length === 1 ? 'goal matches' : 'goals match'} “${text.trim()}”.` : `No goal matches “${text.trim()}”. Try a skill such as SQL, or clear the search.`)}</p>
      {chosen && <Button variant="ghost" className="mt-3" onClick={() => show(false)}>Keep {chosen}</Button>}
    </div>
  )
}
