import StatusKey from './StatusKey'
import { Component, lazy, Suspense, useState, type ReactNode } from 'react'

const SkillScene = lazy(() => import('./three/SkillScene'))

export interface SkillNode { id: string; label: string; have: boolean }
export interface SkillMapProps { layout: 'orbit' | 'climb'; nodes: SkillNode[]; goal?: string; selected: string; onSelect: (id: string) => void }

// The map repeats what the page already lists, so if 3D fails the page carries on without it.
export class Guard extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

export function hasWebGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch { return false }
}

/** An interactive three.js view of skills. */
export default function SkillMap({ label, ...props }: SkillMapProps & { label: string }) {
  const [supported] = useState(hasWebGL)
  const none = <p className="text-sm text-muted">The 3D view is not available in this browser.</p>
  if (!supported) return none
  return (
    <Guard fallback={none}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <StatusKey have={props.nodes.filter((n) => n.have).length} learn={props.nodes.filter((n) => !n.have).length} goal={props.goal} />
        <p className="text-xs text-muted">Point at a shape, or tap it, to see its name.</p>
      </div>
      <div role="img" aria-label={label} className="h-96 overflow-hidden rounded-xl border border-line bg-bg bg-radial from-accent/15 to-transparent to-70% sm:h-[26rem]">
        <Suspense fallback={<p className="p-4 text-sm text-muted">Loading 3D view…</p>}><SkillScene {...props} /></Suspense>
      </div>
    </Guard>
  )
}
