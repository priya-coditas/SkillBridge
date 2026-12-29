import { Check, CircleX, Copy } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { METRIC, VERBS } from '../services/atsService'
import { skillName } from '../services/careerService'
import { resumeBullet, webAddress } from '../services/proofService'
import { canCheck, CheckError, checkRepo, newCode, repoOf, sameRepo, type RepoCheck } from '../services/repoCheck'
import { useCareerStore } from '../store/useCareerStore'
import { Button } from './ui'
import { Modal } from './ui/Modal'

/** Links a skill to real work and turns it into a point for the resume. */
export default function ProjectForm({ skill, onClose }: { skill: string; onClose: () => void }) {
  const { proofs, setProject, proofCode, setProofCode } = useCareerStore()
  const old = proofs[skill]?.project
  const [form, setForm] = useState({ title: old?.title ?? '', url: old?.url ?? '', did: old?.did ?? '' })
  const [error, setError] = useState('')
  const [copied, setCopied] = useState('')
  const [checks, setChecks] = useState<RepoCheck[]>([])
  const [busy, setBusy] = useState(false)
  const running = useRef<AbortController>(null)
  const url = webAddress(form.url)
  const complete = !!(form.title.trim() && form.did.trim() && url)
  const bullet = complete ? resumeBullet({ ...form, url: url! }) : ''
  const tips = [!VERBS.test(form.did) && 'Start with a verb such as Built, Led or Reduced.', !METRIC.test(form.did) && 'Add a number if you have one, such as “for 200 users”.'].filter(Boolean)
  const field = 'mt-1 w-full rounded-xl border border-line bg-raised px-3 py-2 font-normal'
  const repo = url && repoOf(url)
  // The same project may already have passed for another skill. Then the code is not needed again.
  const known = !!repo && Object.values(proofs).some((p) => p.project?.verified && sameRepo(p.project.verified.repo, repo))
  const verified = old?.verified && url === old.url ? old.verified : undefined

  useEffect(() => { if (!proofCode) setProofCode(newCode()) }, [proofCode, setProofCode])
  useEffect(() => () => running.current?.abort(), []) // closing the form stops a check

  /** The project as entered, or null after saying what is missing. */
  const read = () => {
    setError('')
    if (!form.title.trim() || !form.did.trim()) setError('Fill in the project name and what you did.')
    else if (!url) setError('Enter a full web address, such as github.com/you/project.')
    else return { title: form.title.trim(), did: form.did.trim(), url }
    return null
  }
  const save = () => {
    const project = read()
    if (!project) return
    setProject(skill, { ...project, verified })
    onClose()
  }
  const runCheck = async () => {
    const project = read()
    if (!project || !repo) return
    const controller = new AbortController()
    running.current = controller
    setProject(skill, { ...project, verified })
    setBusy(true)
    setChecks([])
    try {
      const result = await checkRepo(repo, skill, proofCode, known, controller.signal)
      if (controller.signal.aborted) return
      setProject(skill, { ...project, verified: result.verified ?? undefined })
      setChecks(result.checks)
    } catch (e) {
      if (controller.signal.aborted) return
      setError(e instanceof CheckError ? e.message : 'The check did not finish. Try again.')
    }
    setBusy(false)
  }
  const copy = (text: string) => navigator.clipboard?.writeText(text).then(() => { setCopied(text); setTimeout(() => setCopied(''), 1500) })
  const copyButton = (text: string) => <button type="button" onClick={() => copy(text)} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-accent underline">{copied === text ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}{copied === text ? 'Copied' : 'Copy'}</button>

  return (
    <Modal title={`Your ${skillName(skill)} project`} onClose={onClose}>
      <form className="min-h-0 space-y-3 overflow-y-auto p-0.5 text-sm font-semibold" onSubmit={(e) => { e.preventDefault(); save() }}>
        <label className="block">Project name<input type="text" maxLength={80} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={field} /></label>
        <label className="block">Link to the work<input type="text" inputMode="url" placeholder="github.com/you/project" value={form.url} disabled={busy} onChange={(e) => { setForm({ ...form, url: e.target.value }); setChecks([]) }} className={field} /></label>
        <label className="block">What you did with {skillName(skill)}<textarea rows={3} maxLength={300} value={form.did} onChange={(e) => setForm({ ...form, did: e.target.value })} className={field} /></label>
        {form.did.trim() && tips.length > 0 && <ul className="list-disc pl-5 text-xs font-normal text-muted">{tips.map((t) => <li key={String(t)}>{t}</li>)}</ul>}
        {bullet && (
          <div className="rounded-xl bg-raised p-3 font-normal">
            <p className="mb-1 text-xs font-semibold text-muted">Point for your resume</p>
            <p className="break-words">{bullet}</p>
            {copyButton(bullet)}
          </div>
        )}
        {error && <p role="alert" className="font-normal text-bad">{error}</p>}
        {repo && canCheck(skill) ? (
          <section aria-label="Check on GitHub" className="space-y-2 rounded-xl border border-line p-3 font-normal">
            <h4 className="font-semibold">{verified ? 'Proven' : 'Make it Proven'}</h4>
            {verified || known
              ? <p className="text-xs text-muted">{verified ? `Checked on GitHub. ${verified.evidence}. You can take the code out of the README.` : 'You have already shown this project is yours, so no code is needed.'}</p>
              : <div className="text-xs text-muted"><p>Add this code anywhere in the project’s README or description, then check. It shows you can edit the project. You can remove it afterwards.</p><code className="mt-2 mr-3 inline-block rounded bg-raised px-2 py-1 text-ink">{proofCode}</code>{copyButton(proofCode)}</div>}
            <ul aria-live="polite" className="space-y-1.5 empty:hidden">
              {checks.map((c) => (
                <li key={c.id} className="flex gap-2">
                  {c.passed ? <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-good" /> : <CircleX aria-hidden className="mt-0.5 size-4 shrink-0 text-bad" />}
                  <span className="min-w-0 break-words"><span className="sr-only">{c.passed ? 'Passed: ' : 'Not passed: '}</span>{c.label}{!c.passed && <span className="block text-xs text-muted">{c.tip}</span>}</span>
                </li>
              ))}
            </ul>
            <Button variant="ghost" disabled={busy} onClick={runCheck}>{busy ? 'Checking…' : verified ? 'Check again' : 'Save and check on GitHub'}</Button>
            <p className="text-xs text-muted">This asks GitHub about the project. Your resume is not sent.</p>
          </section>
        ) : (
          <p className="text-xs font-normal text-muted">{canCheck(skill) ? 'This will be saved as Linked. Only a public GitHub project can be checked and marked as Proven.' : `This will be saved as Linked. ${skillName(skill)} cannot be checked from code.`} Make sure an interviewer can see it.</p>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          {old && <Button variant="ghost" disabled={busy} className="text-bad" onClick={() => { setProject(skill); onClose() }}>Remove</Button>}
          <Button type="submit" disabled={busy}>Save project</Button>
        </div>
      </form>
    </Modal>
  )
}
