import { AnimatePresence, motion } from 'framer-motion'
import { Check, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import roles from '../data/roles.json'
import { addToSkills, jdKeywords, roleKeywords } from '../services/keywordService'
import { useCareerStore } from '../store/useCareerStore'

/** Keywords the resume text does not mention yet, from the job description or, without one, the chosen goal. Choosing one adds it to the Skills section. */
export default function KeywordSuggestions({ draft, onChange }: { draft: string; onChange: (text: string) => void }) {
  const { jd, roleId, skills } = useCareerStore()
  const [added, setAdded] = useState('')
  const role = roles.find((r) => r.id === roleId)
  const fromJob = !!jd?.skills.length
  const words = useMemo(() => (jd?.skills.length ? jdKeywords(jd, draft) : role ? roleKeywords(role.skills, draft) : null), [jd, role, draft])

  if (!words) return <p className="text-xs text-muted">Add a job description on the Job Match page, or choose a goal on My Resume, to get keyword suggestions here.</p>
  const total = words.missing.length + words.present.length
  return (
    <section aria-label={fromJob ? 'Keywords from your job description' : 'Keywords for your goal'}>
      <h4 className="flex justify-between gap-2 font-semibold">{fromJob ? 'Job keywords' : `Keywords for ${role?.title}`}<span className="shrink-0 text-muted">{words.present.length} of {total}</span></h4>
      <div aria-hidden className="mt-1 h-1.5 overflow-hidden rounded-full bg-line"><motion.div className="h-full bg-good" initial={false} animate={{ width: `${(words.present.length / total) * 100}%` }} /></div>
      {words.missing.length > 0 ? (
        <>
          <p className="mt-2 text-xs text-muted">{!fromJob && 'Based on your goal. Add a job description for closer suggestions. '}Missing from your resume. Choose one to add it to your Skills section, but only if you really have it.</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            <AnimatePresence initial={false}>
              {words.missing.map((k) => (
                <motion.li key={k.id} layout exit={{ opacity: 0, scale: 0.7 }}>
                  <button type="button" onClick={() => { onChange(addToSkills(draft, k.term)); setAdded(k.term) }} className="press inline-flex items-center gap-1 rounded-full border border-dashed border-line px-2.5 py-1 text-xs hover:border-accent hover:text-accent">
                    <Plus aria-hidden className="size-3" /><span className="sr-only">Add </span>{k.term}{k.required && <span className="text-warn"> · required</span>}{skills.some((s) => s.id === k.id) && <span className="text-good"> · in your skills</span>}
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </>
      ) : <p className="mt-2 text-xs text-good">Your resume mentions every skill {fromJob ? 'in the job description' : 'listed for this role'}.</p>}
      {words.present.length > 0 && <ul aria-label="Keywords already in your resume" className="mt-2 flex flex-wrap gap-1.5">{words.present.map((k) => <li key={k.id} className="inline-flex items-center gap-1 rounded-full border border-good px-2 py-0.5 text-xs text-good"><Check aria-hidden className="size-3" />{k.term}</li>)}</ul>}
      <p role="status" className="text-xs text-muted">{words.present.some((k) => k.term === added) && <span className="mt-2 block">Added “{added}” to Skills. Also mention it where you used it.</span>}</p>
    </section>
  )
}
