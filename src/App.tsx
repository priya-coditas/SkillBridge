import { MotionConfig, motion } from 'framer-motion'
import { lazy, Suspense, useEffect, useState } from 'react'
import ErrorBoundary from './components/ErrorBoundary'
import Header from './components/layout/Header'
import Sidebar from './components/layout/Sidebar'
import { BottomNav } from './components/layout/nav'
import { useNotSaving } from './services/safeStorage'
import { useThemeStore } from './store/useThemeStore'
import Welcome from './sections/Welcome'

const Careers = lazy(() => import('./sections/Careers'))
const JobMatch = lazy(() => import('./sections/JobMatch'))
const ProveIt = lazy(() => import('./sections/ProveIt'))
const LearningPath = lazy(() => import('./sections/LearningPath'))
const Trending = lazy(() => import('./sections/Trending'))
const pages = {
  careers: { title: 'My Resume', View: Careers },
  job: { title: 'Job Match', View: JobMatch },
  prove: { title: 'Prove It', View: ProveIt },
  path: { title: 'Learning Path', View: LearningPath },
  trending: { title: 'Trending', View: Trending },
}
type Id = 'welcome' | keyof typeof pages

const fromHash = (): Id => {
  const id = location.hash.slice(1).split('/')[0] // a page may add detail after a slash, as in #path/react
  return Object.hasOwn(pages, id) ? (id as Id) : 'welcome'
}

const Loading = () => (
  <div role="status" className="space-y-4">
    <span className="sr-only">Loading…</span>
    {['h-8 w-48', 'h-40', 'h-28'].map((size) => <div key={size} className={`animate-pulse rounded-2xl bg-raised motion-reduce:animate-none ${size}`} />)}
  </div>
)

export default function App() {
  const [current, setCurrent] = useState<Id>(fromHash)
  const theme = useThemeStore((s) => s.theme)
  const notSaving = useNotSaving()

  useEffect(() => { document.documentElement.classList.toggle('dark', theme === 'dark') }, [theme])
  useEffect(() => {
    const onHash = () => { setCurrent(fromHash()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  if (current === 'welcome') return <MotionConfig reducedMotion="user"><Welcome /></MotionConfig>
  const { title, View } = pages[current]

  return (
    <MotionConfig reducedMotion="user">
      <Header page={title} />
      <div className="flex">
        <Sidebar current={current} />
        <main className="min-w-0 flex-1 overflow-x-clip p-4 pb-24 sm:p-6 sm:pb-24 lg:px-8 lg:pb-8">
          {notSaving && <p role="alert" className="mb-5 rounded-2xl border border-warn bg-surface p-4 text-sm"><strong>Your changes are not being saved.</strong> <span className="text-muted">This browser is blocking storage or has run out of space. You can keep working, but anything new will be lost when you reload or close this tab.</span></p>}
          <motion.div key={current} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
            <ErrorBoundary><Suspense fallback={<Loading />}><View /></Suspense></ErrorBoundary>
          </motion.div>
        </main>
      </div>
      <BottomNav current={current} />
    </MotionConfig>
  )
}
