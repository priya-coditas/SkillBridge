import { motion } from 'framer-motion'
import { Moon, Sun } from 'lucide-react'
import { useCareerStore } from '../../store/useCareerStore'
import { useThemeStore } from '../../store/useThemeStore'
import Logo from './Logo'

export default function Header({ page }: { page: string }) {
  const { theme, toggleTheme } = useThemeStore()
  const profile = useCareerStore((s) => s.profile)
  const title = profile?.name || profile?.role
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur">
      <div className="flex h-16 items-center gap-3 px-4 lg:px-6">
        <a href="/welcome" aria-label="SkillBridge home" className="flex items-center gap-2 font-bold"><Logo /><span className="hidden sm:inline">SkillBridge</span></a>
        <div className="shrink-0 border-l border-line pl-3">
          <h1 className="truncate text-sm font-semibold">{page}</h1>
        </div>
        {title && (
          <motion.a href="/careers" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} title="From your resume. Edit it on My Resume." className="group ml-auto flex min-w-0 items-center gap-2 rounded-full border border-line py-1 pl-1 pr-3 hover:border-accent">
            <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-white dark:text-slate-950">{title.split(' ').filter((_, i, all) => i === 0 || i === all.length - 1).map((w) => w[0]).join('').toUpperCase()}</span>
            <span className="min-w-0 max-w-56 leading-tight">
              <span className="block truncate text-sm font-semibold">{title}</span>
              {profile?.name && profile.role && <span className="block truncate text-xs text-muted">{profile.role}</span>}
            </span>
          </motion.a>
        )}
        <button type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} className={`press shrink-0 ${title ? '' : 'ml-auto'} rounded-lg border border-line p-2`}>
          <motion.span key={theme} initial={{ rotate: -90, scale: 0.4 }} animate={{ rotate: 0, scale: 1 }} className="block">{theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}</motion.span>
        </button>
      </div>
    </header>
  )
}
