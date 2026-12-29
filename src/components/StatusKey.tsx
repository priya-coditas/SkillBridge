import { Award, Star } from 'lucide-react'

/** Marks a skill as yours (green award) or still to learn (violet diamond). Shape as well as colour, so it never relies on colour alone. */
export function StatusMark({ have }: { have: boolean }) {
  return have
    ? <Award aria-hidden className="size-4 shrink-0 text-have" strokeWidth={2.5} />
    : <span aria-hidden className="inline-flex size-4 shrink-0 items-center justify-center"><span className="size-2.5 rotate-45 bg-learn" /></span>
}

/** What the two colours mean, with how many skills are in each. */
export default function StatusKey({ have, learn, goal }: { have: number; learn: number; goal?: string }) {
  const item = 'inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-sm font-semibold'
  return (
    <ul aria-label="Your skills at a glance" className="flex flex-wrap gap-2">
      <li className={`${item} border-have bg-have/15`}><StatusMark have />You have it<strong className="text-base">{have}</strong></li>
      <li className={`${item} border-learn bg-learn/15`}><StatusMark have={false} />To learn<strong className="text-base">{learn}</strong></li>
      {goal && <li className={`${item} border-[#f59e0b] bg-[#f59e0b]/15`}><Star aria-hidden className="size-4 fill-[#f59e0b] text-[#f59e0b]" /><span className="sr-only">Goal: </span>{goal}</li>}
    </ul>
  )
}
