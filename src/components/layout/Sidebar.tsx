import { motion } from 'framer-motion'
import { SideNav } from './nav'

/** The menu on large screens. Small screens use BottomNav. */
export default function Sidebar({ current }: { current: string }) {
  return (
    <motion.aside layoutRoot className="sticky top-16 z-20 hidden h-[calc(100vh-4rem)] w-72 shrink-0 overflow-y-auto border-r border-line bg-surface px-3 py-5 lg:block">
      <nav aria-label="Pages"><SideNav current={current} /></nav>
    </motion.aside>
  )
}
