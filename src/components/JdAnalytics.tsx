import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import skillList from '../data/skills.json'
import { skillName } from '../services/careerService'
import type { JdProfile } from '../services/jdService'
import { backed } from '../services/proofService'
import { useCareerStore } from '../store/useCareerStore'
import { CategoryRings, MentionBars } from './JobCharts'
import StatusKey, { StatusMark } from './StatusKey'
import { Card, LinkButton } from './ui'
import { CountUp, TiltCard } from './ui/motion'

function Stat({ index, label, value, note }: { index: number; label: string; value: ReactNode; note: string }) {
  return (
    <TiltCard index={index} raised className="p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs text-muted">{note}</p>
    </TiltCard>
  )
}

/** What the score leaves out, so a high match is not mistaken for a complete one. */
function NotScored({ terms }: { terms: string[] }) {
  if (!terms.length) return null
  return (
    <div className="mt-5 rounded-xl border border-warn p-4">
      <h4 className="text-sm font-semibold">Not in the score: check these yourself</h4>
      <p className="mb-3 mt-0.5 text-xs text-muted">These look like skills or tools, but SkillBridge does not know them or they are too broad to score. Some may be ordinary names.</p>
      <ul className="flex flex-wrap gap-2">
        {terms.map((t) => <li key={t} className="rounded-full border border-dashed border-line px-3 py-1 text-sm">{t}</li>)}
      </ul>
    </div>
  )
}

export default function JdAnalytics({ jd, owned, hasResume }: { jd: JdProfile; owned: string[]; hasResume: boolean }) {
  const setRole = useCareerStore((s) => s.setRole)
  const proofs = useCareerStore((s) => s.proofs)
  const have = (id: string) => owned.includes(id)
  const unknown = jd.unknown ?? []
  const asked = jd.skills.map((s) => s.id)
  const required = jd.skills.filter((s) => s.required)
  const nice = jd.skills.filter((s) => !s.required)
  const matched = jd.skills.filter((s) => have(s.id))
  // Required skills count double towards the score.
  const weight = (list: typeof jd.skills) => list.reduce((sum, s) => sum + (s.required ? 2 : 1), 0)
  const score = jd.skills.length ? Math.round((weight(matched) / weight(jd.skills)) * 100) : 0
  const gap = [...required, ...nice].filter((s) => !have(s.id)).map((s) => s.id)
  const weak = matched.filter((s) => !backed(proofs[s.id]))
  const weakRequired = weak.filter((s) => s.required).length
  const extra = owned.filter((id) => !asked.includes(id))
  const categories = [...new Set(skillList.map((s) => s.category))]
    .map((name) => {
      const inside = jd.skills.filter((s) => skillList.find((x) => x.id === s.id)?.category === name)
      return { name, inside }
    })
    .filter((c) => c.inside.length)
    .sort((a, b) => b.inside.length - a.inside.length)
  const mentioned = [...jd.skills].sort((a, b) => b.mentions - a.mentions).slice(0, 8)
  const count = (list: typeof jd.skills) => `${list.filter((s) => have(s.id)).length} of ${list.length}`

  if (!jd.skills.length) {
    return (
      <Card title="Job match">
        <p className="text-sm text-muted">No known skills found in that job description.</p>
        <NotScored terms={unknown} />
      </Card>
    )
  }

  return (
    <>
      <Card title="Job match">
        {!hasResume && <p className="mb-3 text-sm text-warn"><a href="#careers" className="font-semibold underline">Add your resume</a> to compare it with this job.</p>}
        {hasResume && <div className="mb-4"><StatusKey have={matched.length} learn={gap.length} /></div>}
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat index={0} label="Match score" value={hasResume ? <><CountUp value={score} />%</> : '–'} note={unknown.length ? `Leaves out ${unknown.length} ${unknown.length === 1 ? 'term' : 'terms'}, listed below` : 'Required skills count double'} />
          <Stat index={1} label="Required skills" value={hasResume ? count(required) : String(required.length)} note={hasResume ? 'on your resume' : 'asked for'} />
          <Stat index={2} label="Nice to have" value={hasResume ? count(nice) : String(nice.length)} note={hasResume ? 'on your resume' : 'asked for'} />
          <Stat index={3} label="Experience asked" value={jd.minYears === null ? '–' : `${jd.minYears}+ yrs`} note={jd.minYears === null ? 'Not stated' : 'Minimum in the description'} />
        </ul>

        {hasResume && matched.length > 0 && (
          <div className={`mt-4 flex flex-wrap items-center gap-3 rounded-xl border p-4 text-sm ${weak.length ? 'border-warn' : 'border-have'}`}>
            <p className="min-w-0 flex-1 basis-64"><strong>{matched.length} matched, {matched.length - weak.length} you can back up.</strong>{' '}
              {weak.length ? <span className="text-muted">Nothing behind {weak.map((s) => skillName(s.id)).join(', ')} yet{weakRequired > 0 && (weak.length === 1 ? ', and it is required' : `, and ${weakRequired} of them ${weakRequired === 1 ? 'is' : 'are'} required`)}.</span> : <span className="text-muted">Every match is tested or linked to your work.</span>}</p>
            {weak.length > 0 && <LinkButton href="#prove" variant="ghost" onClick={() => setRole('jd')}>Prove these skills<ArrowRight className="cta-icon size-4" /></LinkButton>}
          </div>
        )}

        <ul className={`mt-5 grid gap-3 ${mentioned[0].mentions > 1 ? 'lg:grid-cols-2' : ''}`}>
          <TiltCard index={0} flat raised className="p-4">
            <h4 className="text-sm font-semibold">{hasResume ? 'Coverage by category' : 'Skills asked by category'}</h4>
            <p className="mb-4 mt-0.5 text-xs text-muted">Each part of a ring is one skill the job asks for. Choose a ring to see them.</p>
            <CategoryRings categories={categories} have={have} compare={hasResume} />
          </TiltCard>
          {mentioned[0].mentions > 1 && (
            <TiltCard index={1} flat raised className="p-4">
              <h4 className="text-sm font-semibold">Most mentioned in the description</h4>
              <p className="mb-3 mt-0.5 text-xs text-muted">{hasResume && `You have ${mentioned.filter((s) => have(s.id)).length} of these ${mentioned.length}. `}Choose a skill to see where the job first names it.</p>
              <MentionBars skills={mentioned} have={have} compare={hasResume} />
            </TiltCard>
          )}
        </ul>

        {([['Required', required], ['Nice to have', nice]] as const).map(([name, list]) => list.length > 0 && (
          <div key={name} className="mt-5">
            <h4 className="mb-2 text-sm font-semibold">{name}</h4>
            <ul className="flex flex-wrap gap-2">
              {list.map((s, i) => (
                <motion.li key={s.id} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.03 }} title={s.evidence} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm ${!hasResume ? 'border-line' : have(s.id) ? 'border-have bg-have/15' : 'border-learn bg-learn/15'}`}>
                  {hasResume && <StatusMark have={have(s.id)} />}
                  {skillName(s.id)}
                  {hasResume && <span className="sr-only">{have(s.id) ? ' (you have it)' : ' (to learn)'}</span>}
                </motion.li>
              ))}
            </ul>
          </div>
        ))}

        <NotScored terms={unknown} />

        {hasResume && (
          <p className="mt-5 text-sm">
            {gap.length ? <><strong>Gap:</strong> {gap.length} {gap.length === 1 ? 'skill' : 'skills'} to learn.</> : unknown.length ? 'Your resume lists every skill SkillBridge recognised in this job.' : 'Your resume lists every skill this job asks for.'}
            {extra.length > 0 && <span className="text-muted"> Also on your resume, not asked here: {extra.map(skillName).join(', ')}.</span>}
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-3">
          {gap.length > 0 && <LinkButton href="#path" onClick={() => setRole('jd')}>Compare courses for this job<ArrowRight className="cta-icon size-4" /></LinkButton>}
        </div>
      </Card>
    </>
  )
}
