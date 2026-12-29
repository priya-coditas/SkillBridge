import { motion } from 'framer-motion'
import { BadgeCheck, Check, FileText, Route, Target, TrendingUp } from 'lucide-react'
import { backed } from '../../services/proofService'
import { useCareerStore } from '../../store/useCareerStore'

// These are steps a candidate takes in order.
export const steps = [
  { id: 'careers', label: 'My Resume', short: 'Resume', hint: 'Skills and ATS check', Icon: FileText },
  { id: 'job', label: 'Job Match', short: 'Job', hint: 'Compare with a JD', Icon: Target },
  { id: 'prove', label: 'Prove It', short: 'Prove', hint: 'Back up your skills', Icon: BadgeCheck },
  { id: 'path', label: 'Learning Path', short: 'Path', hint: 'Choose your courses', Icon: Route },
]
export const explore = [{ id: 'trending', label: 'Trending', short: 'Trending', hint: 'New courses and blogs', Icon: TrendingUp }]

function useDone(): Record<string, boolean> {
  const { analysed, jd, roleId, picks, done, proofs } = useCareerStore()
  return { careers: analysed, job: !!jd, prove: Object.values(proofs).some(backed), path: !!roleId && (Object.keys(picks).length > 0 || done.length > 0) }
}

export function SideNav({ current }: { current: string }) {
  const done = useDone()
  return (
    <>
      {[{ title: 'Your journey', items: steps, ordered: true }, { title: 'Explore', items: explore, ordered: false }].map((group) => (
        <div key={group.title} className="mt-5 border-t border-line pt-5 first:mt-0 first:border-0 first:pt-0">
          <p className="mb-3 px-3 text-xs font-semibold text-muted">{group.title}</p>
          <ul>
            {group.items.map(({ id, label, hint, Icon }, i) => (
              <li key={id} className="relative pb-1">
                {group.ordered && i < group.items.length - 1 && <span aria-hidden className={`absolute -bottom-2 left-[29px] top-12 w-0.5 rounded-full ${done[id] ? 'bg-good/50' : 'bg-line'}`} />}
                <a href={`/${id}`} aria-current={current === id ? 'page' : undefined} className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors ${current === id ? '' : 'hover:bg-raised'}`}>
                  {current === id && <motion.span aria-hidden layoutId="side-active" transition={{ type: 'spring', stiffness: 380, damping: 32 }} className="absolute inset-0 rounded-xl border border-accent/30 bg-accent/10" />}
                  <span className={`relative flex size-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${current === id ? 'border-accent bg-accent text-white dark:text-slate-950' : done[id] ? 'border-good/40 bg-good/10 text-good' : 'border-line bg-surface text-muted group-hover:border-accent group-hover:text-accent'}`}>
                    <Icon aria-hidden className="size-4" />
                    {done[id] && <span className="absolute -right-1.5 -top-1.5 flex size-4 items-center justify-center rounded-full border-2 border-surface bg-good text-white dark:text-slate-950"><Check aria-hidden className="size-2.5" strokeWidth={4} /><span className="sr-only">Done</span></span>}
                  </span>
                  <span className="relative min-w-0">
                    <span className={`block text-sm font-semibold ${current === id ? 'text-accent' : ''}`}>{label}</span>
                    <span className="block truncate text-xs text-muted">{hint}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  )
}

/** Tabs along the bottom on small screens. */
export function BottomNav({ current }: { current: string }) {
  const done = useDone()
  return (
    <motion.nav layoutRoot aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
      {[...steps, ...explore].map(({ id, short, Icon }) => (
        <a key={id} href={`/${id}`} aria-current={current === id ? 'page' : undefined} className={`relative flex flex-col items-center gap-1 py-2 text-xs ${current === id ? 'font-semibold text-accent' : 'text-muted'}`}>
          {current === id && <motion.span aria-hidden layoutId="tab-active" className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-accent" />}
          <Icon className="size-5" />{short}
          {done[id] && <span className="absolute right-[24%] top-1.5 size-2 rounded-full bg-good"><span className="sr-only">done</span></span>}
        </a>
      ))}
    </motion.nav>
  )
}
