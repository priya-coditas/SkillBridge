import { motion } from 'framer-motion'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { steps } from './layout/nav'
import { Guard, hasWebGL } from './SkillMap'
import { Button, LinkButton } from './ui'
import { Modal } from './ui/Modal'

const JourneyScene = lazy(() => import('./three/JourneyScene'))

const KEY = 'la-intro-seen'
/** Storage can be blocked. Then the intro is not opened by itself, so it cannot come back on every visit. */
export function introSeen() {
  try { return localStorage.getItem(KEY) !== null } catch { return true }
}

const labels = steps.map((s) => s.label)
/** What each page does with what the page before it found. */
const text: Record<string, string> = {
  careers: 'Add your resume to see the skills it shows and what to fix for applicant tracking systems.',
  job: 'Take those skills to a job description and see which ones match and which are missing.',
  prove: 'Back up the skills you have with short challenges and links to your projects.',
  path: 'Learn the skills you are missing, in order, with free and paid courses to compare.',
}

/** A pop-up that shows the way through the app, one page at a time. */
export default function IntroTour({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0)
  const [supported] = useState(hasWebGL)
  useEffect(() => { try { localStorage.setItem(KEY, '1') } catch { /* not remembered */ } }, [])

  const { id, label } = steps[step]
  const last = step === steps.length - 1
  return (
    <Modal title="How SkillBridge works" wide onClose={onClose}>
      <div className="min-h-0 overflow-y-auto p-1">
        {supported && (
          <Guard fallback={null}>
            {/* The buttons below do the same, so screen readers can skip the picture. */}
            <div aria-hidden className="h-56 overflow-hidden rounded-xl border border-line bg-bg bg-radial from-accent/15 to-transparent to-70% sm:h-80">
              <Suspense fallback={null}><JourneyScene labels={labels} step={step} onStep={setStep} /></Suspense>
            </div>
          </Guard>
        )}

        <ol className="mt-4 grid grid-cols-4 gap-2">
          {steps.map((s, i) => (
            <li key={s.id}>
              <button type="button" onClick={() => setStep(i)} aria-label={`Step ${i + 1}: ${s.label}`} aria-current={i === step ? 'step' : undefined} className={`flex w-full flex-col items-center gap-1 border-t-2 pt-2 text-xs transition-colors sm:text-sm ${i <= step ? 'border-accent' : 'border-line'} ${i === step ? 'font-semibold text-accent' : 'text-muted hover:text-ink'}`}>
                <s.Icon aria-hidden className="size-5" />{s.short}
              </button>
            </li>
          ))}
        </ol>

        <div aria-live="polite" className="mt-5 min-h-28 sm:min-h-20">
          <motion.div key={id} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }}>
            <p className="flex flex-wrap items-center gap-2 text-xl font-bold tracking-tight">
              {step > 0 && <><span className="text-muted">{steps[step - 1].label}</span><ArrowRight aria-label="to" className="size-5 text-accent" /></>}
              {step === 0 && 'Start at '}{label}
            </p>
            <p className="mt-1 max-w-[60ch] text-muted">{text[id]}</p>
          </motion.div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}><ArrowLeft aria-hidden className="size-4" />Back</Button>
          <a href={`#${id}`} className="text-sm font-semibold text-accent hover:underline">Open {label}</a>
          <span className="ml-auto">
            {last
              ? <LinkButton href="#careers">Start with my resume<ArrowRight aria-hidden className="cta-icon size-4" /></LinkButton>
              : <Button onClick={() => setStep(step + 1)}>Next: {steps[step + 1].label}<ArrowRight aria-hidden className="cta-icon size-4" /></Button>}
          </span>
        </div>
      </div>
    </Modal>
  )
}
