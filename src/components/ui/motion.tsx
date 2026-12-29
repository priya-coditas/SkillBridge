import { animate, motion, useReducedMotion, useSpring } from 'framer-motion'
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'

/** Counts from the last value to the new one. */
export function CountUp({ value }: { value: number }) {
  const still = useReducedMotion()
  const from = useRef(0)
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (still) { from.current = value; setShown(value); return }
    const run = animate(from.current, value, { duration: 0.9, ease: 'easeOut', onUpdate: (v) => { from.current = v; setShown(Math.round(v)) } })
    return () => run.stop()
  }, [value, still])
  return <><span aria-hidden>{shown}</span><span className="sr-only">{value}</span></>
}

const R = 44
/** A ring that fills to `value` percent. `ghost` draws a lighter arc for a projected value. */
export function ScoreRing({ value, ghost, color = 'var(--accent)', label, children }: { value: number; ghost?: number; color?: string; label: string; children: ReactNode }) {
  const arc = (v: number) => ({ initial: { pathLength: 0 }, animate: { pathLength: v / 100 }, transition: { duration: 0.9, ease: 'easeOut' as const } })
  return (
    <div role="img" aria-label={`${label}: ${value}`} className="relative size-32 shrink-0">
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" fill="none" strokeWidth="9">
        <circle cx="50" cy="50" r={R} stroke="var(--line)" />
        {ghost !== undefined && ghost > value && <motion.circle cx="50" cy="50" r={R} stroke="var(--good)" strokeOpacity="0.4" {...arc(ghost)} />}
        {value > 0 && <motion.circle cx="50" cy="50" r={R} stroke={color} {...arc(value)} />}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  )
}

/** A short burst of dots behind a button, played each time `play` goes up. */
export function Burst({ play }: { play: number }) {
  const still = useReducedMotion()
  if (!play || still) return null
  return (
    <span aria-hidden key={play} className="pointer-events-none absolute left-1/2 top-1/2">
      {Array.from({ length: 14 }, (_, i) => {
        const angle = (i / 14) * Math.PI * 2
        const reach = 46 + (i % 3) * 16
        return <motion.span key={i} className="absolute size-1.5 rounded-full" style={{ background: ['var(--accent)', 'var(--good)', 'var(--warn)'][i % 3] }}
          initial={{ x: 0, y: 0, opacity: 1 }} animate={{ x: Math.cos(angle) * reach, y: Math.sin(angle) * reach, opacity: 0 }} transition={{ duration: 0.8, ease: 'easeOut' }} />
      })}
    </span>
  )
}

// The glow follows the pointer. Set on the element, so moving the mouse does not re-render the card.
const follow = (e: PointerEvent<HTMLElement>) => {
  const box = e.currentTarget.getBoundingClientRect()
  e.currentTarget.style.setProperty('--x', `${e.clientX - box.left}px`)
  e.currentTarget.style.setProperty('--y', `${e.clientY - box.top}px`)
}

const TILT = 7 // degrees at the edge
const spring = { stiffness: 260, damping: 22 }
/** Props that make a motion element lean towards the mouse in 3D. Pair with the `quest tilt` classes for the glow. `flat` keeps it level. */
export function useTilt(flat = false) {
  const off = !!useReducedMotion() || flat
  const rotateX = useSpring(0, spring)
  const rotateY = useSpring(0, spring)
  const onPointerLeave = () => { rotateX.set(0); rotateY.set(0) }
  useEffect(() => { if (off) { rotateX.set(0); rotateY.set(0) } }, [off, rotateX, rotateY])
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    follow(e)
    if (off || e.pointerType !== 'mouse') return // a finger is there to scroll
    const box = e.currentTarget.getBoundingClientRect()
    rotateX.set((0.5 - (e.clientY - box.top) / box.height) * TILT * 2)
    rotateY.set(((e.clientX - box.left) / box.width - 0.5) * TILT)
  }
  return { style: { rotateX, rotateY, transformPerspective: 900 }, onPointerMove, onPointerLeave }
}

/** How a card appears: it rises into place, a little after the one before it. */
export const appear = (index: number) => ({
  initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true },
  transition: { duration: 0.4, ease: 'easeOut' as const, delay: (index % 6) * 0.06, layout: { duration: 0.35 } },
})

/** A list item that leans towards the mouse in 3D, with a glow under it. `index` staggers how a list appears; `sorts` slides the card to its new place when the order changes; `flat` keeps it level; `raised` sets it off from a panel around it. */
export function TiltCard({ index, sorts, flat, raised, className = '', children }: { index: number; sorts?: boolean; flat?: boolean; raised?: boolean; className?: string; children: ReactNode }) {
  const tilt = useTilt(flat)
  return (
    <motion.li layout={sorts && 'position'} {...appear(index)} {...tilt} className={`quest quest-lift tilt relative rounded-2xl border border-line ${raised ? 'bg-raised' : 'bg-surface'}`}>
      <div className={`relative h-full ${className}`}>{children}</div>
    </motion.li>
  )
}
