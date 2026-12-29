import { motion } from 'framer-motion'
import { useState } from 'react'
import { markSkills, skillName } from '../services/careerService'
import type { JdSkill } from '../services/jdService'
import { StatusMark } from './StatusKey'

type Have = (id: string) => boolean
const said = (have: boolean) => (have ? ' (you have it)' : ' (to learn)')

const times = (n: number) => (n === 1 ? 'once' : `${n} times`)

/** A ring with one arc per skill. */
function Ring({ states }: { states: ('have' | 'learn' | 'plain')[] }) {
  const R = 40
  const around = 2 * Math.PI * R
  const gap = states.length > 1 ? 5 : 0
  const arc = around / states.length - gap
  const colors = { have: 'var(--have)', learn: 'var(--learn)', plain: 'var(--accent)' }
  return (
    <svg aria-hidden viewBox="0 0 100 100" className="size-full -rotate-90" fill="none" strokeWidth="10">
      {states.map((state, i) => (
        <motion.circle key={i} cx="50" cy="50" r={R} stroke={colors[state]} strokeDasharray={`${arc} ${around - arc}`} strokeDashoffset={-(i * (arc + gap) + gap / 2)}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.08, duration: 0.3 }} />
      ))}
    </svg>
  )
}

/** A ring for each category. Choose one to see its skills. */
export function CategoryRings({ categories, have, compare }: { categories: { name: string; inside: JdSkill[] }[]; have: Have; compare: boolean }) {
  const [picked, setPicked] = useState('')
  const current = categories.find((c) => c.name === picked) ?? categories[0]
  const ordered = (list: JdSkill[]) => [...list].sort((a, b) => Number(have(b.id)) - Number(have(a.id)))
  return (
    <>
      <ul className="grid grid-cols-3 gap-1 sm:grid-cols-4 lg:grid-cols-3">
        {categories.map(({ name, inside }) => {
          const got = inside.filter((s) => have(s.id)).length
          const active = name === current.name
          return (
            <li key={name}>
              <button type="button" aria-pressed={active} onClick={() => setPicked(name)} title={inside.map((s) => skillName(s.id)).join(', ')} className={`press flex h-full w-full flex-col items-center gap-1.5 rounded-xl border p-2 ${active ? 'border-accent bg-accent/10' : 'border-transparent hover:bg-line/50'}`}>
                <span className="relative size-20">
                  <Ring states={ordered(inside).map((s) => (!compare ? 'plain' : have(s.id) ? 'have' : 'learn'))} />
                  <span className="absolute inset-0 flex items-center justify-center text-lg font-bold">{compare ? <>{got}<span className="text-sm font-normal text-muted">/{inside.length}</span></> : inside.length}</span>
                </span>
                <span className="text-center text-xs font-semibold leading-tight">{name}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <div aria-live="polite" className="mt-3 rounded-xl bg-surface p-3 text-sm">
        <p className="mb-1.5 font-semibold">{current.name}</p>
        <p className="flex flex-wrap gap-x-4 gap-y-1.5">
          {ordered(current.inside).map((s) => <span key={s.id} className="inline-flex items-center gap-1.5">{compare && <StatusMark have={have(s.id)} />}{skillName(s.id)}{compare && <span className="sr-only">{said(have(s.id))}</span>}</span>)}
        </p>
      </div>
    </>
  )
}

/** A bar for each skill, longest first. Its length matches how often the job names the skill. */
export function MentionBars({ skills, have, compare }: { skills: JdSkill[]; have: Have; compare: boolean }) {
  const [picked, setPicked] = useState('')
  const current = skills.find((s) => s.id === picked) ?? skills[0]
  const max = Math.max(...skills.map((s) => s.mentions))
  return (
    <>
      <ul>
        {skills.map((s, i) => {
          const active = s.id === current.id
          return (
            <li key={s.id}>
              <button type="button" aria-pressed={active} onClick={() => setPicked(s.id)} title={`${skillName(s.id)}: named ${times(s.mentions)}`} className={`grid w-full grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center gap-3 rounded-lg px-2 py-2 text-left text-sm transition-colors ${active ? 'bg-accent/10' : 'hover:bg-line/50'}`}>
                <span className="flex min-w-0 items-center gap-2">{compare && <StatusMark have={have(s.id)} />}<span className={active ? 'font-bold' : 'font-medium'}>{skillName(s.id)}</span>{compare && <span className="sr-only">{said(have(s.id))}</span>}</span>
                <span className="flex items-center gap-2 border-l border-muted/40 pr-10">
                  <motion.span aria-hidden initial={{ width: 0 }} animate={{ width: `${(s.mentions / max) * 100}%` }} transition={{ duration: 0.6, ease: 'easeOut', delay: i * 0.04 }}
                    className={`h-4 shrink-0 rounded-r ${!compare ? 'bg-accent' : have(s.id) ? 'bg-have' : 'bg-learn'}`} />
                  <span className="shrink-0 font-semibold tabular-nums">{s.mentions}<span className="sr-only"> {s.mentions === 1 ? 'mention' : 'mentions'}</span></span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <div aria-live="polite" className="mt-3 rounded-xl bg-surface p-3 text-sm">
        <p className="font-semibold">{skillName(current.id)}<span className="font-normal text-muted"> · {current.required ? 'required' : 'nice to have'} · named {times(current.mentions)}</span></p>
        <p className="mt-1.5 break-words text-muted">“…{markSkills(current.evidence, 'job').map((p, i) => (p.skill === current.id ? <mark key={i} className="rounded bg-accent/20 px-0.5 font-semibold text-ink">{p.text}</mark> : p.text))}…”</p>
      </div>
    </>
  )
}
