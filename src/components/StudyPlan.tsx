import { motion } from 'framer-motion'
import { CalendarCheck } from 'lucide-react'
import { useState } from 'react'
import { skillName } from '../services/careerService'
import type { Option } from '../services/pathService'
import { Slider } from './ui'

export interface PlanItem { course: Option; skills: string[] }

/** The courses left on the path, one after another, at your weekly pace. */
export default function StudyPlan({ items, uncovered, onSelect }: { items: PlanItem[]; uncovered: string[]; onSelect: (skill: string) => void }) {
  const [pace, setPace] = useState(5)
  const total = items.reduce((sum, i) => sum + (i.course.hours ?? 0), 0)
  const weeks = Math.ceil(total / pace)
  const finish = new Date()
  finish.setDate(finish.getDate() + Math.ceil((total / pace) * 7))
  const untimed = items.filter((i) => i.course.hours === null).length

  if (!items.length && !uncovered.length) return <p className="text-sm text-good">Nothing left to plan. You have every skill for this goal.</p>
  let before = 0
  return (
    <div className="space-y-4">
      <div className="grid gap-4 rounded-xl bg-raised p-4 sm:grid-cols-2 sm:items-center">
        <Slider label="Hours you can study each week" value={pace} min={1} max={20} onChange={setPace} />
        {total > 0 && (
          <p className="flex items-center gap-3 text-sm">
            <CalendarCheck aria-hidden className="size-8 shrink-0 text-accent" />
            <span><strong className="block text-lg leading-tight">{untimed ? 'Timed courses done by' : 'Finish around'} {finish.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</strong><span className="text-muted">about {weeks} {weeks === 1 ? 'week' : 'weeks'} if you start today</span></span>
          </p>
        )}
      </div>
      <ol aria-label="Study plan" className="space-y-1">
        {items.map(({ course, skills }) => {
          const hours = course.hours
          const start = before
          before += hours ?? 0
          const first = Math.floor(start / pace) + 1
          const last = Math.max(first, Math.ceil(before / pace))
          const when = hours === null ? 'Length not stated' : first === last ? `Week ${first}` : `Weeks ${first}–${last}`
          return (
            <li key={course.id}>
              <button type="button" onClick={() => onSelect(skills[0])} title={`${course.title} · ${course.platform}${hours === null ? '' : ` · about ${hours} h`}`} className="grid w-full items-center gap-x-4 gap-y-2 rounded-xl p-3 text-left text-sm transition-colors hover:bg-raised sm:grid-cols-[minmax(0,15rem)_1fr_9.5rem]">
                <span className="min-w-0"><span className="block font-semibold">{skills.map(skillName).join(', ')}</span><span className="block truncate text-xs text-muted">{course.title}</span></span>
                <span aria-hidden className="relative h-3 rounded bg-line/60">
                  {hours !== null && total > 0 && <motion.span className="absolute inset-y-0 min-w-1 rounded bg-accent" initial={false} animate={{ left: `${(start / total) * 100}%`, width: `${(hours / total) * 100}%` }} transition={{ duration: 0.5, ease: 'easeOut' }} />}
                </span>
                <span className="text-xs sm:text-right"><strong className="font-semibold">{when}</strong>{hours !== null && <span className="whitespace-nowrap text-muted"> · {hours} h</span>}</span>
              </button>
            </li>
          )
        })}
      </ol>
      {(untimed > 0 || uncovered.length > 0) && (
        <p className="text-xs text-muted">
          {untimed > 0 && `${untimed} ${untimed === 1 ? 'course has' : 'courses have'} no stated length, so the date above leaves ${untimed === 1 ? 'it' : 'them'} out. `}
          {uncovered.length > 0 && `No course in this list for ${uncovered.map(skillName).join(', ')}.`}
        </p>
      )}
    </div>
  )
}
