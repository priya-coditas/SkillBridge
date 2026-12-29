import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, ChevronDown, Plus, Trash2, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import AtsReview from '../components/AtsReview'
import GoalPicker from '../components/GoalPicker'
import SavedDocument from '../components/SavedDocument'
import SkillMap, { type SkillNode } from '../components/SkillMap'
import UploadBox from '../components/UploadBox'
import { Button, Card, LinkButton, PageTitle } from '../components/ui'
import { Confirm } from '../components/ui/Modal'
import skillList from '../data/skills.json'
import { atsScore, checkAts } from '../services/atsService'
import { extractSkills, skillName } from '../services/careerService'
import { keepDocument, keepEdit } from '../services/documentVault'
import { goalOf } from '../services/pathService'
import { extractProfile } from '../services/profileService'
import { useCareerStore } from '../store/useCareerStore'

export default function Careers() {
  const { skills, removed, analysed, roleId, addSkill, removeSkill, setRole, clear, ats, jd, resumeDoc, done, saveResume, deleteResume } = useCareerStore()
  const [replacing, setReplacing] = useState(false)
  const [message, setMessage] = useState('')
  const [clearing, setClearing] = useState(false)
  const [node, setNode] = useState('')
  const saved = !!ats || !!resumeDoc

  const analyseResume = (text: string, file?: File) => {
    const found = extractSkills(text)
    saveResume(found, checkAts(text), keepDocument('resume', text, file), extractProfile(text, file?.name))
    setReplacing(false)
    setMessage(found.length ? `Found ${found.length} skills. Check the list and correct it if needed.` : 'No known skills found. Add them manually below.')
  }
  const recheck = (text: string) => {
    // Keep the user's own corrections: skills added by hand stay, and ones they removed do not come back.
    const next = extractSkills(text).filter((s) => !removed.includes(s.id))
    const byHand = skills.filter((s) => s.evidence === 'Added by you' && !next.some((n) => n.id === s.id))
    const checks = checkAts(text)
    const was = ats && atsScore(ats)
    const now = atsScore(checks)
    saveResume([...next, ...byHand], checks, keepEdit('resume', text, resumeDoc), extractProfile(text, resumeDoc?.name), removed)
    setMessage(was === null || was === now ? `Re-checked. Your ATS score is ${now}.` : `Re-checked. Your ATS score went from ${was} to ${now}.`)
  }
  const reset = (action: () => void) => { action(); setReplacing(false); setMessage('') }
  const owned = skills.map((s) => s.id)
  // Learned on the Learning Path, but not on the resume.
  const learned = done.filter((id) => !owned.includes(id))
  const gap = goalOf(roleId, jd)?.skills.filter((id) => !owned.includes(id) && !learned.includes(id)) ?? []
  const learnedIds = learned.join()
  const gapIds = gap.join()
  const nodes = useMemo<SkillNode[]>(() => [
    ...skills.map((s) => ({ id: s.id, label: skillName(s.id), have: true })),
    ...learnedIds.split(',').filter(Boolean).map((id) => ({ id, label: skillName(id), have: true })),
    ...gapIds.split(',').filter(Boolean).map((id) => ({ id, label: skillName(id), have: false })),
  ], [skills, learnedIds, gapIds])
  const picked = nodes.find((n) => n.id === node)
  const categories = [...new Set(skillList.map((s) => s.category))]

  const uploadBox = <UploadBox title={saved ? 'Add a new resume' : 'Add your resume'} note={saved ? 'This replaces the current resume, its ATS score and your skills list.' : undefined} pasteLabel="Or paste the text" action="Find my skills" onText={analyseResume} />

  return (
    <>
      <PageTitle title="My Resume">Upload your resume to see your skills and what to learn next. Files are read in your browser and never uploaded.</PageTitle>

      {saved && <SavedDocument kind="resume" title="Your resume" info={resumeDoc} message={message} replacing={replacing} onReplace={() => setReplacing(!replacing)} onDelete={() => reset(deleteResume)} onEdit={recheck} />}
      {saved && replacing && uploadBox}

      <div className={`grid items-start gap-5 ${analysed ? 'xl:grid-cols-[2fr_3fr]' : 'xl:grid-cols-[3fr_2fr]'}`}>
        {(analysed || !saved) && (
          <div className="grid min-w-0 gap-5">
            {!saved && uploadBox}
            {analysed && (
              <>
                <Card title="Choose your goal">
                  <GoalPicker value={roleId} onChange={setRole} />
                  {gap.length > 0 && <motion.p key={roleId} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-3 text-sm"><strong>Skills to gain:</strong> {gap.map(skillName).join(', ')}</motion.p>}
                  <LinkButton href="#path" className="mt-4">{gap.length || !roleId ? 'Build my learning path' : 'View my path'}<ArrowRight className="cta-icon size-4" /></LinkButton>
                </Card>
                <AtsReview checks={ats} skills={skills} jd={jd} />
              </>
            )}
          </div>
        )}

        <Card title="Your skills">
          {skills.length > 0 && (
            <div className="mb-4">
              <SkillMap layout="orbit" nodes={nodes} selected={node} onSelect={setNode} label={`3D map of your ${skills.length + learned.length} skills${gap.length ? ` and ${gap.length} to gain` : ''}. The same skills are listed on this page.`} />
              <p role="status" className="mt-2 text-sm">{picked
                ? <><strong>{picked.label}:</strong> {learned.includes(picked.id) ? 'learned on your Learning Path. Not on your resume yet.' : picked.have ? skills.find((s) => s.id === picked.id)?.evidence : <>not on your resume yet. <a href={`#path/${picked.id}`} className="text-accent underline">See courses</a></>}</>
                : <span className="text-muted">Choose a skill in the map to see where it came from.</span>}</p>
            </div>
          )}
          {!skills.length && <p className="text-sm text-muted">{analysed ? 'No skills listed.' : 'Nothing analysed yet.'}</p>}
          <label className="my-4 block text-sm font-semibold">Add a missing skill
            <span className="relative mt-1.5 block">
              <Plus aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-accent" />
              <select value="" onChange={(e) => addSkill(e.target.value)} className="w-full cursor-pointer appearance-none rounded-xl border border-line bg-raised py-2.5 pl-9 pr-9 font-normal transition hover:border-accent">
                <option value="" disabled>Choose a skill…</option>
                {categories.map((category) => {
                  const left = skillList.filter((s) => s.category === category && !owned.includes(s.id))
                  return left.length > 0 && <optgroup key={category} label={category}>{left.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>
                })}
              </select>
              <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            </span>
          </label>
          {categories.map((category) => {
            const inside = skills.filter((s) => skillList.find((x) => x.id === s.id)?.category === category)
            return inside.length > 0 && (
              <div key={category} className="mb-3">
                <p className="mb-1 text-xs font-semibold uppercase text-muted">{category}</p>
                <div className="flex flex-wrap gap-2">
                  <AnimatePresence>
                    {inside.map((s, i) => (
                      <motion.span key={s.id} layout title={s.evidence} initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1, transition: { delay: i * 0.04 } }} exit={{ opacity: 0, scale: 0.7 }}
                        className="inline-flex items-center gap-1 rounded-full border border-accent bg-accent/15 py-1 pl-3 pr-2 text-sm">
                        {skillName(s.id)}
                        <button type="button" onClick={() => removeSkill(s.id)} aria-label={`Remove ${skillName(s.id)}`} className="rounded-full transition hover:rotate-90 hover:text-bad"><X className="size-3.5" /></button>
                      </motion.span>
                    ))}
                  </AnimatePresence>
                </div>
              </div>
            )
          })}
          {learned.length > 0 && (
            <div className="mb-3">
              <p className="mb-1 text-xs font-semibold uppercase text-muted">Learned on your path</p>
              <div className="flex flex-wrap gap-2">
                {learned.map((id) => <button key={id} type="button" onClick={() => addSkill(id)} aria-label={`Add ${skillName(id)} to my skills`} className="press inline-flex items-center gap-1 rounded-full border border-good py-1 pl-2 pr-3 text-sm text-good"><Plus className="size-3.5" />{skillName(id)}</button>)}
              </div>
              <p className="mt-1 text-xs text-muted">Select one to add it to your skills. Remember to add it to your resume file too.</p>
            </div>
          )}
          {analysed && <Button variant="ghost" className="mt-3" onClick={() => setClearing(true)}><Trash2 className="size-4" />Clear all my data</Button>}
        </Card>
      </div>

      {clearing && (
        <Confirm title="Clear all your data?" action="Clear everything" onConfirm={() => reset(clear)} onClose={() => setClearing(false)}>
          This removes your resume, skills, job description, goal, chosen courses, learned skills, passed challenges and linked projects. To remove only the resume, use Delete at the top of this page.
        </Confirm>
      )}
    </>
  )
}
