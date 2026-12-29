import { BadgeCheck, Circle, CircleDashed, ClipboardCheck, Link2 } from 'lucide-react'
import type { Level } from '../services/proofService'

export const LEVELS = {
  claimed: { label: 'Claimed', hint: 'Listed, nothing behind it yet', Icon: Circle, style: 'border-warn text-warn' },
  linked: { label: 'Linked', hint: 'Linked to your work, not checked', Icon: Link2, style: 'border-line text-ink' },
  tested: { label: 'Tested', hint: 'Passed the challenge', Icon: ClipboardCheck, style: 'border-accent text-accent' },
  proven: { label: 'Proven', hint: 'Your project was checked on GitHub', Icon: BadgeCheck, style: 'border-have bg-have/15 text-good' },
  missing: { label: 'Not yet', hint: 'Not on your resume', Icon: CircleDashed, style: 'border-line text-muted' },
}

export default function LevelBadge({ level }: { level: Level }) {
  const { label, hint, Icon, style } = LEVELS[level]
  return <span title={hint} className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style}`}><Icon aria-hidden className="size-3.5" />{label}</span>
}
