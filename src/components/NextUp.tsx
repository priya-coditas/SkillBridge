import { motion } from 'framer-motion'
import { ArrowDown, Check, ExternalLink } from 'lucide-react'
import type { Option } from '../services/pathService'
import { Button, LinkButton } from './ui'

/** The one thing to do next on the path: a skill, its course and a way to start. */
export default function NextUp({ skill, course, chosen, options, filtered, onOpen, onLearned }: { skill: string; course?: Option; chosen: boolean; options: number; filtered: boolean; onOpen: () => void; onLearned: () => void }) {
  const facts = course && [course.platform, course.level, course.hours === null ? 'duration not stated' : `about ${course.hours} h`, course.cost].filter(Boolean).join(' · ')
  return (
    <section aria-label="Next up" className="rounded-2xl border border-accent bg-surface p-4 sm:p-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <motion.div key={skill} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} aria-live="polite" className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">Next up</p>
          <h3 className="text-lg font-bold">{skill}</h3>
          {course
            ? <p className="mt-1 text-sm">{chosen ? 'Your course' : 'Suggested course'}: <strong>{course.title}</strong><span className="block text-muted">{facts}</span></p>
            : <p className="mt-1 text-sm text-muted">{filtered ? 'No course matches your cost filter.' : 'No course listed yet. Search links are below.'}</p>}
        </motion.div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {course?.url && <LinkButton href={course.url} external>Start course<ExternalLink aria-label="opens in a new tab" className="size-4" /></LinkButton>}
          <Button variant={course?.url ? 'ghost' : 'primary'} onClick={onOpen}><ArrowDown className="size-4" />{options > 1 ? `Compare ${options} options` : 'See details'}</Button>
          <Button variant="ghost" onClick={onLearned}><Check className="size-4" />I have learned this</Button>
        </div>
      </div>
    </section>
  )
}
