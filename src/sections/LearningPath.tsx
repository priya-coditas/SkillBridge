import { motion } from 'framer-motion'
import { ArrowDown, Check, Flag, Play } from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'
import CourseOptions from '../components/CourseOptions'
import GoalPicker from '../components/GoalPicker'
import NextUp from '../components/NextUp'
import QuestCard from '../components/QuestCard'
import SkillCourses from '../components/SkillCourses'
import SkillMap from '../components/SkillMap'
import StudyPlan from '../components/StudyPlan'
import { Card, Chips, LinkButton, PageTitle } from '../components/ui'
import { CountUp, ScoreRing, TiltCard } from '../components/ui/motion'
import skillList from '../data/skills.json'
import { skillName } from '../services/careerService'
import { findRoles, goalOf, isFree, isPaid, optionsFor, roadmap } from '../services/pathService'
import { backed } from '../services/proofService'
import { useCareerStore } from '../store/useCareerStore'

const onHash = (listen: () => void) => {
  window.addEventListener('hashchange', listen)
  return () => window.removeEventListener('hashchange', listen)
}

/** The whole path, or the courses for one skill when the address names it, as in #path/react. */
export default function LearningPath() {
  const skill = useSyncExternalStore(onHash, () => location.hash.split('/')[1])
  return skillList.some((s) => s.id === skill) ? <SkillCourses key={skill} skill={skill} /> : <FullPath />
}

function FullPath() {
  const { skills, roleId, jd, picks, done, proofs, setRole, pick, toggleDone } = useCareerStore()
  const [cost, setCost] = useState<'all' | 'free' | 'paid'>('all')
  const [cheer, setCheer] = useState({ skill: '', count: 0 })
  const [open, setOpen] = useState<string>()
  const [view, setView] = useState<'climb' | 'plan'>('climb')
  const [query, setQuery] = useState('')
  const owned = skills.map((s) => s.id)
  const goal = goalOf(roleId, jd)

  const steps = goal ? roadmap(owned, goal.skills) : []
  const toLearn = steps.flatMap((s) => s.skills)
  const list = (skill: string) => optionsFor(skill).filter((o) => cost === 'all' || (cost === 'free' ? isFree(o) : isPaid(o)))
  // Your choice, or the first in the list until you choose.
  const chosenFor = (skill: string) => list(skill).find((o) => o.id === picks[skill]) ?? list(skill)[0]
  const left = toLearn.filter((s) => !done.includes(s.id))
  // A course that covers two skills is counted once.
  const courses = [...new Map(left.flatMap((s) => { const c = chosenFor(s.id); return c ? [[c.id, c] as const] : [] })).values()]
  const hours = Math.round(courses.reduce((sum, c) => sum + (c.hours ?? 0), 0))
  const unknown = courses.filter((c) => c.hours === null).length
  const have = goal ? goal.skills.filter((s) => owned.includes(s) || done.includes(s)) : []
  const ready = goal?.skills.length ? Math.round((have.length / goal.skills.length) * 100) : 0

  const weak = have.filter((s) => !backed(proofs[s]))

  const next = left[0]
  const learned = (id: string) => {
    if (!done.includes(id)) setCheer({ skill: id, count: cheer.count + 1 })
    toggleDone(id)
  }
  const jumpTo = (id: string) => {
    setOpen(id)
    document.getElementById(`skill-${id}`)?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  return (
    <>
      <PageTitle title="Learning Path">From the skills you have to the role you want, with courses from several platforms to compare.</PageTitle>

      <Card title="Your target" className={goal ? 'bg-gradient-to-br from-accent/15 to-surface' : ''}>
        <div className={goal ? 'grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center' : ''}>
          {goal && (
            <div className="justify-self-center">
              <ScoreRing label="Percent ready" value={ready} color={ready === 100 ? 'var(--good)' : undefined}><strong className="text-2xl"><CountUp value={ready} />%</strong><span className="text-xs text-muted">ready</span></ScoreRing>
            </div>
          )}
          <div className="min-w-0">
            <GoalPicker value={roleId} onChange={(v) => { setRole(v); setOpen(undefined) }} query={query} onQuery={setQuery} hasJob={!!jd?.skills.length} hideRoles={!goal} />
            {goal && <p className="mt-2 text-sm">{left.length} {left.length === 1 ? 'skill' : 'skills'} to learn · {courses.length} {courses.length === 1 ? 'course' : 'courses'} · about {hours} hours{unknown > 0 && ` (plus ${unknown} with no stated duration)`}</p>}
            {have.length > 0 && (
              <ul aria-label="Skills you have" className="mt-3 flex flex-wrap gap-2">
                {have.map((s) => <li key={s} className="inline-flex items-center gap-1 rounded-full border border-good px-2.5 py-0.5 text-xs text-good"><Check className="size-3" />{skillName(s)}</li>)}
              </ul>
            )}
            {!owned.length && <p className="mt-3 text-sm text-warn"><a href="#careers" className="font-semibold underline">Add your resume</a> so skills you already have are left out.</p>}
          </div>
        </div>
      </Card>

      {!goal ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {findRoles(query).map((r, i) => {
            const got = r.skills.filter((s) => owned.includes(s)).length
            return (
              <TiltCard key={r.id} index={i}>
                <button type="button" onClick={() => setRole(r.id)} className="h-full w-full rounded-2xl p-4 text-left">
                  <span className="block font-semibold">{r.title}</span>
                  <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-line"><motion.span className="block h-full bg-accent" initial={{ width: 0 }} animate={{ width: `${(got / r.skills.length) * 100}%` }} transition={{ duration: 0.8 }} /></span>
                  <span className="mt-2 block text-xs text-muted">You have {got} of {r.skills.length} skills</span>
                </button>
              </TiltCard>
            )
          })}
        </ul>
      ) : (
        <>
          {weak.length > 0 && (
            <section aria-label="Back these up first" className="flex flex-wrap items-center gap-3 rounded-2xl border border-warn bg-surface p-4 text-sm">
              <p className="min-w-0 flex-1 basis-64"><strong>Back these up first.</strong> <span className="text-muted">You list {weak.map(skillName).join(', ')}, with no challenge passed or project linked.</span></p>
              <LinkButton href="#prove" variant="ghost">Prove them</LinkButton>
            </section>
          )}
          {next && <NextUp skill={skillName(next.id)} course={chosenFor(next.id)} chosen={chosenFor(next.id)?.id === picks[next.id]} options={list(next.id).length} filtered={cost !== 'all'} onOpen={() => jumpTo(next.id)} onLearned={() => learned(next.id)} />}

          <Card title="Your path">
            <div className="mb-4"><Chips label="Path view" value={view} onChange={setView} options={[{ value: 'climb', label: '3D climb' }, { value: 'plan', label: 'Study plan' }]} /></div>
            {view === 'plan' ? (
              <StudyPlan onSelect={jumpTo} uncovered={left.filter((s) => !chosenFor(s.id)).map((s) => s.id)}
                items={courses.map((course) => ({ course, skills: left.filter((s) => chosenFor(s.id)?.id === course.id).map((s) => s.id) }))} />
            ) : <>
            <SkillMap layout="climb" goal={goal.title} selected={open ?? ''} label={`3D path from you to ${goal.title}. The same steps are listed below.`}
              nodes={[...goal.skills.filter((s) => owned.includes(s)).map((id) => ({ id, label: skillName(id), have: true })), ...toLearn.map((s) => ({ id: s.id, label: skillName(s.id), have: done.includes(s.id) }))]}
              onSelect={(id) => { if (toLearn.some((s) => s.id === id)) jumpTo(id) }} />
            {toLearn.length > 0 && <p className="mt-2 text-sm text-muted">Choose a skill you still need to jump to its courses.</p>}
            </>}
          </Card>

          <Chips label="Cost" value={cost} onChange={setCost} options={[{ value: 'all', label: 'All courses' }, { value: 'free', label: 'Free' }, { value: 'paid', label: 'Paid' }]} />

          <ol>
            {steps.map((step, i) => (
              <motion.li key={step.skills.map((s) => s.id).join()} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.1 }} className="relative pb-6 pl-11">
                <span aria-hidden className="absolute bottom-0 left-[0.95rem] top-8 w-0.5 bg-accent/40" />
                <span aria-hidden className="absolute left-0 top-0 flex size-8 items-center justify-center rounded-full bg-accent text-white dark:text-slate-950">{i === 0 ? <Play className="size-4 fill-current" /> : <ArrowDown className="size-4" />}</span>
                <h3 className="mb-2 pt-1.5 text-sm font-semibold">{i === 0 ? 'Start here' : 'Then learn'}</h3>
                <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
                  {step.skills.map(({ id, prerequisite }, at) => {
                    const course = chosenFor(id)
                    return (
                      <QuestCard key={id} id={id} index={at} prerequisite={prerequisite} course={course} options={list(id).length} status={done.includes(id) ? 'done' : id === next?.id ? 'next' : 'later'}
                        open={open === id} onToggle={() => setOpen(open === id ? undefined : id)} cheer={cheer.skill === id ? cheer.count : 0} onLearned={() => learned(id)}>
                        <CourseOptions filtered={cost !== 'all'} skill={skillName(id)} options={list(id)} chosen={course?.id} onPick={(courseId) => pick(id, courseId)} />
                      </QuestCard>
                    )
                  })}
                </ul>
              </motion.li>
            ))}
            <li className="relative pl-11">
              <span aria-hidden className="absolute left-0 top-0 flex size-8 items-center justify-center rounded-full border border-accent text-accent"><Flag className="size-4" /></span>
              <p className="pt-1.5 text-sm font-semibold">{toLearn.length ? `Ready for ${goal.title}` : `You already list every skill for ${goal.title}.`}</p>
            </li>
          </ol>
          <p className="text-xs text-muted">Course details were taken from each platform's pages and can change. Check cost and content on the platform before you enrol.</p>
        </>
      )}
    </>
  )
}
