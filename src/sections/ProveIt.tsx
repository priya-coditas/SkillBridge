import { ClipboardCheck, ExternalLink, Link2 } from 'lucide-react'
import { useState } from 'react'
import Challenge from '../components/Challenge'
import GoalPicker from '../components/GoalPicker'
import LevelBadge, { LEVELS } from '../components/LevelBadge'
import ProjectForm from '../components/ProjectForm'
import { Button, Card, LinkButton, PageTitle } from '../components/ui'
import { CountUp, ScoreRing, TiltCard } from '../components/ui/motion'
import { skillName } from '../services/careerService'
import { goalOf } from '../services/pathService'
import { backed, levelOf, type Level } from '../services/proofService'
import { canCheck, repoOf } from '../services/repoCheck'
import { useCareerStore } from '../store/useCareerStore'

const ORDER: Level[] = ['claimed', 'missing', 'linked', 'tested', 'proven']

export default function ProveIt() {
  const { skills, done, roleId, jd, proofs, setRole } = useCareerStore()
  const [open, setOpen] = useState<{ skill: string; form: 'test' | 'project' }>()
  const claimed = [...new Set([...skills.map((s) => s.id), ...done])]
  const goal = goalOf(roleId, jd)
  const level = (id: string) => levelOf(claimed.includes(id), proofs[id])
  const sorted = (ids: string[]) => [...ids].sort((a, b) => ORDER.indexOf(level(a)) - ORDER.indexOf(level(b)))
  const forGoal = goal ? sorted(goal.skills) : []
  const others = sorted([...new Set([...claimed, ...Object.keys(proofs).filter((id) => backed(proofs[id]))])].filter((id) => !forGoal.includes(id)))
  const ready = forGoal.filter((id) => backed(proofs[id])).length
  const percent = forGoal.length ? Math.round((ready / forGoal.length) * 100) : 0

  const list = (ids: string[]) => (
    <ul className="grid gap-3 md:grid-cols-2">
      {ids.map((id, i) => {
        const now = level(id)
        const project = proofs[id]?.project
        return (
          <TiltCard key={id} index={i} sorts className="flex flex-col gap-4 p-4">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 font-semibold">{skillName(id)}<LevelBadge level={now} /></p>
              {project ? <a href={project.url} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1 text-xs text-accent underline"><span className="truncate">{project.title}</span><ExternalLink aria-label="opens in a new tab" className="size-3 shrink-0" /></a>
                : <p className="text-xs text-muted">{now === 'tested' && !claimed.includes(id) ? 'Passed the challenge. Not on your resume yet.' : LEVELS[now].hint}</p>}
              {project && <p className="text-xs text-muted">{project.verified ? `Checked ${new Date(project.verified.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}. ${project.verified.evidence}.` : repoOf(project.url) && canCheck(id) ? 'Link not checked. Edit the project to check it on GitHub.' : 'Link not checked.'}</p>}
            </div>
            <div className="mt-auto flex flex-wrap gap-2">
              {now === 'missing' && <LinkButton variant="ghost" href={`/path/${id}`}>See courses</LinkButton>}
              <Button variant={now === 'claimed' ? 'primary' : 'ghost'} aria-label={`${proofs[id]?.testedAt ? 'Retake' : 'Take'} the ${skillName(id)} challenge`} onClick={() => setOpen({ skill: id, form: 'test' })}><ClipboardCheck className="size-4" />{proofs[id]?.testedAt ? 'Retake challenge' : 'Take challenge'}</Button>
              <Button variant="ghost" aria-label={`${project ? 'Edit' : 'Add'} ${skillName(id)} project`} onClick={() => setOpen({ skill: id, form: 'project' })}><Link2 className="size-4" />{project ? 'Edit project' : 'Add project'}</Button>
            </div>
          </TiltCard>
        )
      })}
    </ul>
  )

  return (
    <>
      <PageTitle title="Prove It">A skill on a resume is a claim. Pass a short challenge or link real work, so you can back it up in an interview. A GitHub project that passes our checks makes it Proven.</PageTitle>

      <Card title="Your target role">
        <GoalPicker value={roleId} onChange={setRole} hasJob={!!jd?.skills.length} />
        {!claimed.length && <p className="mt-3 text-sm text-warn"><a href="/careers" className="font-semibold underline">Add your resume</a> to see which skills you already claim.</p>}
      </Card>

      {goal && (
        <Card title={`Skills for ${goal.title}`}>
          <div className="mb-5 flex flex-wrap items-center gap-5">
            <ScoreRing label="Percent of skills backed up" value={percent} color={percent === 100 ? 'var(--good)' : undefined}><strong className="text-2xl"><CountUp value={percent} />%</strong><span className="text-xs text-muted">backed up</span></ScoreRing>
            <div className="min-w-0 flex-1 basis-56">
              <p className="font-semibold">You can back up {ready} of {forGoal.length} skills</p>
              <ul aria-label="Skills at each level" className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                {ORDER.map((l) => <li key={l} className="inline-flex items-center gap-1.5"><LevelBadge level={l} /><strong>{forGoal.filter((id) => level(id) === l).length}</strong></li>)}
              </ul>
            </div>
          </div>
          {list(forGoal)}
        </Card>
      )}

      {others.length > 0 && <Card title={goal ? 'Your other skills' : 'Your skills'}>{list(others)}</Card>}

      {open?.form === 'test' && <Challenge skill={open.skill} onClose={() => setOpen(undefined)} />}
      {open?.form === 'project' && <ProjectForm skill={open.skill} onClose={() => setOpen(undefined)} />}
    </>
  )
}
