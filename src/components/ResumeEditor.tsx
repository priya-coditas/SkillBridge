import { AnimatePresence, motion } from 'framer-motion'
import { Check, CheckCircle2, Copy, RotateCcw, Undo2, Wand2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { addContact, addSection, autoFix, autoFixAll, FIX_LABELS, pointsWithoutNumbers, type FixContext } from '../services/atsFixes'
import { atsScore, checkAts, type AtsCheck } from '../services/atsService'
import { useCareerStore } from '../store/useCareerStore'
import KeywordSuggestions from './KeywordSuggestions'
import { Button } from './ui'
import { CountUp } from './ui/motion'

// Checks only the person can answer, with an example of what to type.
const ASK: Record<string, { example: string; long?: boolean; add: (text: string, value: string) => string }> = {
  email: { example: 'you@example.com', add: addContact },
  phone: { example: '+91 98765 43210', add: addContact },
  linkedin: { example: 'linkedin.com/in/your-name', add: addContact },
  education: { example: 'B.Sc. Computer Science, your college, 2022', long: true, add: (t, v) => addSection(t, 'Education', v) },
  experience: { example: 'Job title, company, Jan 2024 – Present\n- What you did and the result', long: true, add: (t, v) => addSection(t, 'Experience', v, /education|certifications?|languages|interests|hobbies|references/i) },
}
const small = 'press inline-flex items-center gap-1 rounded-lg border border-accent px-2 py-1 text-xs font-semibold text-accent hover:bg-accent/10'

function Ask({ check, draft, onApply }: { check: AtsCheck; draft: string; onApply: (text: string, note: string) => void }) {
  const [value, setValue] = useState('')
  const [wrong, setWrong] = useState(false)
  const ask = ASK[check.id]
  const field = 'w-full rounded-lg border border-line bg-raised px-2 py-1 text-xs'
  const add = () => {
    const next = ask.add(draft, value)
    // The same check that found the gap decides whether the answer fills it.
    if (!value.trim() || !checkAts(next).find((c) => c.id === check.id)?.passed) { setWrong(true); return }
    onApply(next, `Added: ${check.label}.`)
  }
  const shared = { value, 'aria-label': check.label, placeholder: ask.example, 'aria-invalid': wrong }
  return (
    <form className="mt-2 space-y-1.5" onSubmit={(e) => { e.preventDefault(); add() }}>
      {ask.long ? <textarea rows={3} {...shared} onChange={(e) => { setValue(e.target.value); setWrong(false) }} className={field} /> : <input type="text" {...shared} onChange={(e) => { setValue(e.target.value); setWrong(false) }} className={field} />}
      {wrong && <p role="alert" className="text-xs text-bad">Write it like this: {ask.example.split('\n')[0]}</p>}
      <button type="submit" className={small}>Add to resume</button>
    </form>
  )
}

/** Edit the resume text and see the ATS score change while typing. Nothing is saved until the button is pressed. */
export default function ResumeEditor({ saved, draft, onChange, onSave }: { saved: string; draft: string; onChange: (text: string) => void; onSave: () => void }) {
  const { profile, jd } = useCareerStore()
  const [copied, setCopied] = useState(false)
  const [past, setPast] = useState<string[]>([])
  const [note, setNote] = useState('')
  const box = useRef<HTMLTextAreaElement>(null)
  const select = useRef<[number, number]>(undefined)
  const context = useMemo<FixContext>(() => ({ role: profile?.role ?? '', wanted: jd?.skills.map((s) => s.id) ?? [] }), [profile, jd])
  const checks = useMemo(() => checkAts(draft), [draft])
  const start = useMemo(() => checkAts(saved), [saved])
  const ready = useMemo(() => Object.fromEntries(checks.filter((c) => !c.passed).map((c) => [c.id, autoFix(c.id, draft, context)])), [checks, draft, context])
  const points = useMemo(() => pointsWithoutNumbers(draft), [draft])
  const score = atsScore(checks)
  const change = score - atsScore(start)
  const fixes = checks.filter((c) => !c.passed).sort((a, b) => b.weight - a.weight)
  const fixed = checks.filter((c) => c.passed && start.some((s) => s.id === c.id && !s.passed))
  const automatic = fixes.filter((c) => ready[c.id])

  const show = (from: number, to: number) => {
    const el = box.current
    if (!el) return
    el.focus()
    el.setSelectionRange(from, to)
    el.scrollTop = Math.max(0, (el.scrollHeight * from) / Math.max(1, el.value.length) - el.clientHeight / 2)
  }
  // After a fix, select the part that changed so it can be checked.
  useEffect(() => {
    if (select.current) show(...select.current)
    select.current = undefined
  }, [draft])
  const apply = (next: string, message: string) => {
    let from = 0
    while (from < next.length && next[from] === draft[from]) from++
    let end = 0
    while (end < Math.min(next.length, draft.length) - from && next.at(-1 - end) === draft.at(-1 - end)) end++
    select.current = [from, next.length - end]
    setPast([...past, draft])
    setNote(message)
    onChange(next)
  }
  const fixAll = () => {
    const { text, changed } = autoFixAll(draft, context)
    apply(text, `Changed: ${changed.join(', ')}. Read it through before you save.`)
  }
  const undo = () => { onChange(past.at(-1)!); setPast(past.slice(0, -1)); setNote('Last fix undone.') }
  const copy = () => navigator.clipboard?.writeText(draft).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) })

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 md:grid-cols-[1fr_18rem]">
        <textarea ref={box} aria-label="Resume text" value={draft} onChange={(e) => { onChange(e.target.value); setPast([]) }} className="h-[36vh] w-full -outline-offset-2! resize-none rounded-xl border border-line bg-raised p-3 text-sm leading-relaxed md:h-[50vh]" />
        <div className="text-sm md:h-[50vh] md:overflow-y-auto md:pr-1">
          <p className="flex items-baseline gap-2">
            <strong className={`text-3xl ${score >= 80 ? 'text-good' : score >= 50 ? 'text-warn' : 'text-bad'}`}><CountUp value={score} /></strong>
            <span className="text-muted">ATS score</span>
            {change !== 0 && <span className={`font-semibold ${change > 0 ? 'text-good' : 'text-bad'}`}>{change > 0 ? '+' : '−'}{Math.abs(change)}</span>}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {automatic.length > 0 && <Button onClick={fixAll}><Wand2 className="size-4" />Fix {automatic.length} automatically</Button>}
            {past.length > 0 && <Button variant="ghost" onClick={undo}><Undo2 className="size-4" />Undo last fix</Button>}
          </div>
          <p role="status" className="mt-1 text-xs text-muted">{note}</p>
          <h4 className="mt-3 font-semibold">ATS fixes</h4>
          <ul className="mt-2 space-y-2">
            <AnimatePresence initial={false}>
              {fixed.map((c) => <motion.li key={`${c.id}-fixed`} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} className="flex gap-2 text-good"><CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0" />{c.label}: fixed</motion.li>)}
              {fixes.map((c) => (
                <motion.li key={c.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-lg border border-line p-2">
                  <span className="flex justify-between gap-2 font-semibold">{c.label}<span className="text-good">+{c.weight}</span></span>
                  <span className="block text-xs text-muted">{c.tip}</span>
                  {ready[c.id] ? <button type="button" className={`${small} mt-2`} onClick={() => apply(ready[c.id]!, `Changed: ${c.label}. Read it through before you save.`)}><Wand2 aria-hidden className="size-3" />{FIX_LABELS[c.id]}</button>
                    : ASK[c.id] ? <Ask check={c} draft={draft} onApply={apply} /> : null}
                  {c.id === 'metrics' && points.length > 0 && (
                    <ul aria-label="Points that could use a number" className="mt-2 space-y-1">
                      {points.map((p) => <li key={p.start}><button type="button" onClick={() => show(p.start, p.end)} className="line-clamp-2 text-left text-xs text-accent underline">{p.text}</button></li>)}
                    </ul>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          {!fixes.length && <p className="mt-2 text-muted">All checks passed.</p>}
          <div className="mt-4"><KeywordSuggestions draft={draft} onChange={(next) => apply(next, 'Keyword added.')} /></div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <p className="mr-auto text-xs text-muted">Your original file is never changed.</p>
        <Button variant="ghost" disabled={draft === saved} onClick={() => { onChange(saved); setPast([]); setNote('') }}><RotateCcw className="size-4" />Undo all</Button>
        <Button variant="ghost" onClick={copy}>{copied ? <Check className="size-4" /> : <Copy className="size-4" />}{copied ? 'Copied' : 'Copy text'}</Button>
        <Button disabled={draft === saved || !draft.trim()} onClick={onSave}>Save and re-check</Button>
      </div>
    </div>
  )
}
