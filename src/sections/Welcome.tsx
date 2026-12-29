import { motion } from 'framer-motion'
import { ArrowRight, BadgeCheck, ExternalLink, FileText, Moon, Play, Route, ShieldCheck, Sun, Target, TrendingUp } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import Logo from '../components/layout/Logo'
import IntroTour, { introSeen } from '../components/IntroTour'
import { Guard, hasWebGL } from '../components/SkillMap'
import { StatusMark } from '../components/StatusKey'
import { Button, LinkButton } from '../components/ui'
import { ScoreRing, TiltCard } from '../components/ui/motion'
import courses from '../data/trending.json'
import { useCareerStore } from '../store/useCareerStore'
import { useThemeStore } from '../store/useThemeStore'

const BridgeScene = lazy(() => import('../components/three/BridgeScene'))

const features = [
  { href: '#careers', title: 'Check your resume', text: 'See the skills it shows and what to fix for applicant tracking systems (ATS), then download it.', Icon: FileText },
  { href: '#job', title: 'Match a job', text: 'Paste a job description and compare it with your skills.', Icon: Target },
  { href: '#prove', title: 'Prove your skills', text: 'Pass short challenges and link your work, so every claim holds up.', Icon: BadgeCheck },
  { href: '#path', title: 'Close the gap', text: 'Get an ordered learning path with free and paid courses to compare.', Icon: Route },
]
const example = [{ name: 'React', have: true }, { name: 'TypeScript', have: true }, { name: 'SQL', have: true }, { name: 'Docker', have: false }, { name: 'AWS', have: false }]

// The newest course from each topic, three at most, so the row stays varied.
const trending = [...courses]
  .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  .filter((c, i, all) => all.findIndex((other) => other.topic === c.topic) === i)
  .slice(0, 3)

/** The same example without 3D, for browsers that cannot draw it. */
function ExampleCard() {
  return (
    <motion.figure initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, delay: 0.1 }} className="panel rounded-2xl border border-line bg-surface p-5 sm:p-7 max-lg:hidden">
      <figcaption className="text-sm font-semibold text-muted">Example result</figcaption>
      <div className="mt-4 flex items-center gap-5">
        <ScoreRing label="Example match in percent" value={60}><strong className="text-2xl">60%</strong><span className="text-xs text-muted">match</span></ScoreRing>
        <p className="text-lg font-semibold">3 of 5 skills matched<span className="mt-1 block text-sm font-normal text-muted">Two left to learn for this job.</span></p>
      </div>
      <ul className="mt-5 divide-y divide-line border-t border-line text-sm">
        {example.map((s) => <li key={s.name} className="flex items-center gap-2.5 py-2.5"><StatusMark have={s.have} /><span className="font-semibold">{s.name}</span><span className="ml-auto text-muted">{s.have ? 'You have it' : 'To learn'}</span></li>)}
      </ul>
    </motion.figure>
  )
}

/** The first screen. It has no menu, so the only thing to do is start. */
export default function Welcome() {
  const { theme, toggleTheme } = useThemeStore()
  const analysed = useCareerStore((s) => s.analysed)
  const [supported] = useState(hasWebGL)
  const [intro, setIntro] = useState(() => !analysed && !introSeen()) // opens by itself once, for new people
  return (
    <div className="welcome flex min-h-dvh flex-col px-4 sm:px-8 lg:px-16">
      <header className="flex h-20 items-center justify-between">
        <h1 className="flex items-center gap-2 text-lg font-bold"><Logo className="size-9" />SkillBridge</h1>
        <button type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} className="press rounded-lg border border-line bg-surface p-2">{theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}</button>
      </header>

      <main className="flex flex-1 flex-col justify-center gap-10 py-6 lg:gap-14">
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-12 xl:grid-cols-[5fr_7fr]">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
            <h2 className="max-w-[16ch] text-4xl font-bold leading-[1.08] tracking-tight text-balance sm:text-6xl 2xl:text-7xl">From your resume to the role you want</h2>
            <p className="mt-5 max-w-[52ch] text-base text-muted sm:text-lg">Add your resume to see the skills you have, the ones a job asks for, and the courses that get you there.</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <LinkButton href="#careers" className="cta-large">{analysed ? 'Continue to my resume' : 'Add my resume'}<ArrowRight className="cta-icon size-5" /></LinkButton>
              {analysed && <LinkButton href="#path" variant="ghost" className="cta-large">Open my learning path</LinkButton>}
              <Button variant="ghost" className="cta-large" onClick={() => setIntro(true)}><Play aria-hidden className="size-4" />How it works</Button>
            </div>
            <p className="mt-5 flex items-center gap-2 text-sm text-muted"><ShieldCheck aria-hidden className="size-4 shrink-0 text-good" />Your resume is read in this browser and never uploaded.</p>
          </motion.div>

          {supported ? (
            <Guard fallback={<ExampleCard />}>
              <figure>
                <div role="img" aria-label={`A resume whose skills form a bridge to a goal. ${example.map((s) => `${s.name}: ${s.have ? 'you have it' : 'to learn'}`).join(', ')}.`} className="-mx-4 h-72 sm:-mx-8 sm:h-[26rem] lg:-mr-12 lg:ml-0 lg:h-[clamp(24rem,54vh,38rem)]">
                  <Suspense fallback={null}><BridgeScene skills={example} paused={intro} /></Suspense>
                </div>
                <figcaption className="mt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-sm text-muted">
                  <span className="font-semibold text-ink">Example: 3 of 5 skills matched</span>
                  <span className="flex items-center gap-1.5"><StatusMark have />You have it</span>
                  <span className="flex items-center gap-1.5"><StatusMark have={false} />To learn</span>
                </figcaption>
              </figure>
            </Guard>
          ) : <ExampleCard />}
        </div>

        <ul className="grid gap-3 md:grid-cols-2 lg:gap-5 xl:grid-cols-4">
          {features.map(({ href, title, text, Icon }, i) => (
            <TiltCard key={href} index={i} className="panel rounded-2xl">
              <a href={href} className="group flex h-full items-start gap-4 rounded-2xl p-5">
                <Icon aria-hidden className="mt-0.5 size-6 shrink-0 text-accent" />
                <span><span className="flex items-center gap-1.5 font-semibold">{title}<ArrowRight aria-hidden className="size-4 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" /></span><span className="mt-1 block text-sm text-muted">{text}</span></span>
              </a>
            </TiltCard>
          ))}
        </ul>

        <section aria-labelledby="welcome-trending">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <h2 id="welcome-trending" className="flex items-center gap-2 text-xl font-bold tracking-tight"><TrendingUp aria-hidden className="size-5 text-accent" />Trending courses</h2>
            <a href="#trending" className="group flex items-center gap-1.5 text-sm font-semibold text-accent">See all courses and blogs<ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" /></a>
          </div>
          <ul className="grid gap-3 md:grid-cols-3 lg:gap-5">
            {trending.map((c, i) => (
              <TiltCard key={c.id} index={i} className="panel rounded-2xl">
                <a href={c.url} target="_blank" rel="noreferrer" className="flex h-full flex-col gap-1.5 rounded-2xl p-5">
                  <span className="text-xs font-semibold text-accent">{c.platform} · {c.topic}</span>
                  <span className="font-semibold">{c.title}<ExternalLink aria-label="opens in a new tab" className="ml-1.5 inline size-3.5 text-muted" /></span>
                  <span className="text-sm text-muted">{c.why}</span>
                </a>
              </TiltCard>
            ))}
          </ul>
        </section>
      </main>
      {intro && <IntroTour onClose={() => setIntro(false)} />}
    </div>
  )
}
