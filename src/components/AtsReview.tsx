import { motion } from 'framer-motion'
import { CheckCircle2 } from 'lucide-react'
import { useState } from 'react'
import { skillName, type FoundSkill } from '../services/careerService'
import { atsScore, type AtsCheck } from '../services/atsService'
import type { JdProfile } from '../services/jdService'
import { Card, Expandable } from './ui'
import { CountUp, ScoreRing } from './ui/motion'

const general = [
  'Use one column. Tables, text boxes and side panels can be read in the wrong order.',
  'Save as a text-based PDF or DOCX. A scanned image cannot be read.',
  'Keep contact details in the body of the page, not in the header or footer.',
  'Spell out a term once with its short form, for example "Continuous Integration (CI/CD)".',
]

export default function AtsReview({ checks, skills, jd }: { checks: AtsCheck[] | null; skills: FoundSkill[]; jd: JdProfile | null }) {
  const [planned, setPlanned] = useState<string[]>([])
  if (!checks) {
    return <Card title="ATS friendly resume"><p className="text-sm text-muted">Add your resume again to see how to improve it for applicant tracking systems (ATS).</p></Card>
  }
  const score = atsScore(checks)
  const fixes = checks.filter((c) => !c.passed).sort((a, b) => b.weight - a.weight)
  const projected = atsScore(checks.map((c) => (planned.includes(c.id) ? { ...c, passed: true } : c)))
  const passed = checks.filter((c) => c.passed)
  // Skills added by hand are not in the resume text.
  const inResume = new Set(skills.filter((s) => s.evidence !== 'Added by you').map((s) => s.id))
  const missing = jd?.skills.filter((s) => !inResume.has(s.id)) ?? []

  return (
    <Card title="ATS friendly resume">
      <div className="flex flex-wrap items-center gap-5">
        <ScoreRing label="ATS score out of 100" value={score} ghost={projected} color={score >= 80 ? 'var(--good)' : score >= 50 ? 'var(--warn)' : 'var(--bad)'}>
          <strong className="text-3xl"><CountUp value={score} /></strong><span className="text-xs text-muted">out of 100</span>
        </ScoreRing>
        <div className="min-w-0 flex-1 basis-48 text-sm">
          <p className="font-semibold">{passed.length} of {checks.length} checks passed</p>
          <p aria-live="polite" className="mt-1 text-muted">{projected > score ? <>Fixing what you ticked would take you to <strong className="text-good">{projected}</strong>.</> : fixes.length ? 'Tick a fix below to see how much it would add.' : 'Nothing left to fix here.'}</p>
        </div>
      </div>

      {fixes.length > 0 && (
        <>
          <h4 className="mb-2 mt-4 text-sm font-semibold">Improve these, most important first</h4>
          <ul className="space-y-2">
            {fixes.map((c, i) => {
              const on = planned.includes(c.id)
              return (
                <motion.li key={c.id} initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }}>
                  <label className={`flex cursor-pointer gap-3 rounded-xl border bg-raised p-3 text-sm transition-colors hover:border-accent ${on ? 'border-good' : 'border-line'}`}>
                    <input type="checkbox" checked={on} onChange={() => setPlanned(on ? planned.filter((x) => x !== c.id) : [...planned, c.id])} className="mt-0.5 size-4 shrink-0 accent-(--accent)" />
                    <span className="min-w-0 flex-1"><strong className="block">{c.label}</strong><span className="text-muted">{c.tip}</span></span>
                    <span className="shrink-0 text-xs font-semibold text-good">+{c.weight}</span>
                  </label>
                </motion.li>
              )
            })}
          </ul>
        </>
      )}

      {jd && (
        <div className="mt-4 text-sm">
          <h4 className="mb-1 font-semibold">Keywords from your job description</h4>
          {missing.length ? (
            <>
              <p className="mb-2 text-muted">Not found in your resume. Add only the ones you really have, using these words.</p>
              <ul className="flex flex-wrap gap-2">{missing.map((s) => <li key={s.id} className="rounded-full border border-dashed border-line px-3 py-1">{skillName(s.id)}{s.required && ' · required'}</li>)}</ul>
            </>
          ) : <p className="text-muted">Your resume mentions every skill found in the job description.</p>}
        </div>
      )}
      {!jd && <p className="mt-4 text-sm text-muted"><a href="/job" className="font-semibold underline">Add a job description</a> to see which keywords your resume is missing.</p>}

      <div className="mt-4 space-y-2">
        <Expandable title="Formatting tips we cannot check automatically"><ul className="list-disc space-y-1 pl-5">{general.map((t) => <li key={t}>{t}</li>)}</ul></Expandable>
        {passed.length > 0 && (
          <Expandable title={`Passed checks (${passed.length})`}>
            <ul className="space-y-1">{passed.map((c) => <li key={c.id} className="flex items-center gap-2"><CheckCircle2 aria-hidden className="size-4 text-good" />{c.label}</li>)}</ul>
          </Expandable>
        )}
      </div>
      <p className="mt-3 text-xs text-muted">Guidance based on common rules. Each employer's system works differently.</p>
    </Card>
  )
}
