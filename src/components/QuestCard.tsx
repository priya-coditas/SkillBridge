import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Building2, Check, ChevronDown, Clock, Cloud, Code, Database, FlaskConical, LayoutTemplate, Palette, Server, Smartphone, Sparkles, Star, Tag, Users, Wrench, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import skillList from '../data/skills.json'
import { skillName } from '../services/careerService'
import { isFree, type Option } from '../services/pathService'
import { Button, LinkButton } from './ui'
import { appear, Burst, useTilt } from './ui/motion'

const icons: Record<string, LucideIcon> = {
  AI: Sparkles, Backend: Server, Data: Database, Design: Palette, DevOps: Wrench, 'Enterprise platforms': Building2, Frontend: LayoutTemplate,
  Infrastructure: Cloud, Mobile: Smartphone, Programming: Code, Quality: FlaskConical, 'Ways of working': Users,
}
const levels = ['Beginner', 'Intermediate', 'Advanced']

function Level({ level }: { level: string }) {
  const at = levels.indexOf(level)
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className="flex items-end gap-0.5">{levels.map((l, i) => <span key={l} className={`w-1 rounded-sm ${i <= at ? 'bg-accent' : 'bg-line'}`} style={{ height: 5 + i * 3 }} />)}</span>
      {level}
    </span>
  )
}

export type QuestStatus = 'done' | 'next' | 'later'
const badges = {
  done: { text: 'Done', style: 'border-have bg-have/15' },
  next: { text: 'Up next', style: 'border-accent bg-accent text-white dark:text-slate-950' },
  later: { text: 'Later', style: 'border-line text-muted' },
}

/** One skill on the path. Opens to show `children`, the courses to compare. */
export default function QuestCard({ id, index, status, prerequisite, course, options, open, onToggle, cheer, onLearned, children }: { id: string; index: number; status: QuestStatus; prerequisite: boolean; course?: Option; options: number; open: boolean; onToggle: () => void; cheer: number; onLearned: () => void; children: ReactNode }) {
  const name = skillName(id)
  const done = status === 'done'
  const Icon = icons[skillList.find((s) => s.id === id)?.category ?? ''] ?? Star
  const badge = badges[status]
  const tilt = useTilt(open) // level while the courses inside are being read
  return (
    <motion.li layout="position" id={`skill-${id}`} {...appear(index)} {...tilt} className={`quest tilt relative flex flex-col rounded-2xl border bg-surface ${open ? 'md:col-span-2' : 'quest-lift'} ${done ? 'border-have' : open || status === 'next' ? 'border-accent' : 'border-line'}`}>
      <div className="relative flex flex-1 flex-col p-4">
        <div className="flex items-start gap-3">
          <span aria-hidden className={`quest-icon flex size-11 shrink-0 items-center justify-center rounded-xl ${done ? 'bg-have/15 text-have' : 'bg-accent/15 text-accent'}`}>
            <motion.span key={String(done)} initial={{ scale: 0.4, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 14 }}>{done ? <Check className="size-6" strokeWidth={3} /> : <Icon className="size-5" />}</motion.span>
          </span>
          <div className="min-w-0 flex-1">
            <h4 className="font-bold">{name}</h4>
            <p className="text-sm text-muted">{course ? `${course.title} · ${course.platform}` : 'No course listed'}</p>
          </div>
          <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.style}`}>{badge.text}</span>
        </div>
        <ul className="my-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
          {course && <li className="inline-flex items-center gap-1.5"><Clock aria-hidden className="size-3.5 text-muted" />{course.hours === null ? 'Length not stated' : `${course.hours} h`}</li>}
          {course?.level && <li><Level level={course.level} /></li>}
          {course?.cost && <li className={`inline-flex items-center gap-1.5 ${isFree(course) ? 'font-semibold text-good' : ''}`}><Tag aria-hidden className="size-3.5" />{course.cost}</li>}
          {prerequisite && <li className="text-muted">Prerequisite for a later skill</li>}
        </ul>
        <div className="mt-auto flex flex-wrap items-center gap-2">
          {course?.url && !done && <LinkButton href={course.url} external aria-label={`Start ${course.title} (opens in a new tab)`}>Start<ArrowRight className="cta-icon size-4" /></LinkButton>}
          <Button variant="ghost" aria-expanded={open} aria-label={`${name}: ${options} ${options === 1 ? 'option' : 'options'}`} onClick={onToggle}>{options} {options === 1 ? 'option' : 'options'}<ChevronDown className={`size-4 transition ${open ? 'rotate-180' : ''}`} /></Button>
          <span className="relative ml-auto">
            <Burst play={done ? cheer : 0} />
            <button type="button" aria-pressed={done} aria-label={`I have learned ${name}`} title={done ? 'Mark as not done' : 'I have learned this'} onClick={onLearned}
              className={`press flex size-10 items-center justify-center rounded-full border-2 ${done ? 'border-have bg-have text-white dark:text-slate-950' : 'border-line text-muted hover:border-have hover:text-have'}`}><Check className="size-5" strokeWidth={3} /></button>
          </span>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="relative overflow-hidden">
            <div className="border-t border-line p-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  )
}
