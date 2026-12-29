import { Environment, Lightformer, Line, RoundedBox, Sparkles } from '@react-three/drei'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useInView, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AdditiveBlending, CanvasTexture, CatmullRomCurve3, MathUtils, NormalBlending, Shape, Vector3, type Group, type Mesh, type PerspectiveCamera, type Sprite } from 'three'
import { palette } from '../../palette'
import { useThemeStore } from '../../store/useThemeStore'
import type { SkillMapProps, SkillNode } from '../SkillMap'
import Label from './Label'

export const HAVE = '#10b981'
export const LEARN = '#8b5cf6'
export const GOAL = '#f59e0b'
/** How much of the scene the camera sees from top to bottom, at the centre. */
const VIEW = 7.5

type Spot = [number, number, number]
type Side = 'above' | 'left' | 'right'
/** Where a label goes. Sideways, it moves out by about half its own width. */
function labelAt(side: Side, label: string, size: number): Spot {
  const half = ((label.length * 20 + 44) / 512) * 1.2 * size
  return side === 'above' ? [0, 0.46 + size * 0.19, 0] : [(side === 'left' ? -1 : 1) * (half + 0.36), 0, 0]
}

/** Shows only the labels that fit: the one pointed at first, then the selected one. Also keeps them inside the view. */
const spot = new Vector3()
function declutter(group: Group, camera: PerspectiveCamera, width: number, height: number, fade: number) {
  const labels: { sprite: Sprite; x: number; y: number; w: number; h: number; order: number }[] = []
  group.traverse((o) => {
    if (!o.userData.label) return
    const sprite = o as Sprite
    sprite.getWorldPosition(spot)
    const distance = spot.distanceTo(camera.position)
    const px = (height / 2 / Math.tan((camera.fov * Math.PI) / 360) / distance) * group.scale.x
    spot.project(camera)
    // A label already on screen gets a small head start, so two close ones do not keep swapping.
    // One that would run off the side is slid back into view.
    const w = sprite.scale.x * px
    const edge = Math.max(0, (width - w) / 2 - 6)
    const x = MathUtils.clamp((spot.x * width) / 2, -edge, edge)
    sprite.center.x = 0.5 - (x - (spot.x * width) / 2) / w
    labels.push({ sprite, x, y: (spot.y * height) / 2, w, h: sprite.scale.y * px * 0.85, order: sprite.userData.rank * 100 - distance + (sprite.userData.shown ? 0.6 : 0) })
  })
  labels.sort((a, b) => b.order - a.order)
  const placed: typeof labels = []
  for (const l of labels) {
    const fits = placed.every((p) => Math.abs(p.x - l.x) * 2 > p.w + l.w + 4 || Math.abs(p.y - l.y) * 2 > p.h + l.h + 2)
    if (fits) placed.push(l)
    l.sprite.userData.shown = fits
    l.sprite.material.opacity = MathUtils.lerp(l.sprite.material.opacity, fits ? 1 : 0, fade)
    l.sprite.visible = l.sprite.material.opacity > 0.03
  }
}

/** Rings around you: skills you have on the inner ones, skills to learn on the outer ones. */
function rings(nodes: SkillNode[]) {
  const points: Vector3[] = new Array(nodes.length)
  const circles: { radius: number; have: boolean }[] = []
  for (const have of [true, false]) {
    let rest = nodes.flatMap((n, i) => (n.have === have ? [i] : []))
    while (rest.length) {
      const radius = 1.9 + circles.length * 1.15
      const room = 5 + circles.length * 3
      // Never leave one or two skills alone on a ring of their own.
      const take = rest.length <= room + 2 ? rest.length : room
      rest.slice(0, take).forEach((node, k) => {
        const a = (k / take) * Math.PI * 2 + circles.length * 0.9
        points[node] = new Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius)
      })
      circles.push({ radius, have })
      rest = rest.slice(take)
    }
  }
  return { points, circles }
}
/** Steps that rise from the start to the goal: a staircase in a wide view, a zigzag up a narrow one. */
const climbPoints = (count: number, tall: boolean) => Array.from({ length: count }, (_, i) => {
  const t = i / (count - 1)
  return tall ? new Vector3((i % 2 ? 1 : -1) * 0.7, -2.9 + t * 5.6, 0) : new Vector3(-5.8 + t * 11.6, -1.7 + t * 3.9, Math.sin(t * Math.PI) * 0.9)
})

/** A soft glow, brighter on a dark background. */
export function Halo({ color, size, dark, strength = 1 }: { color: string; size: number; dark: boolean; strength?: number }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const g = canvas.getContext('2d')!
    const fill = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    fill.addColorStop(0, 'rgba(255,255,255,0.9)')
    fill.addColorStop(0.35, 'rgba(255,255,255,0.3)')
    fill.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = fill
    g.fillRect(0, 0, 128, 128)
    return new CanvasTexture(canvas)
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <sprite scale={size} raycast={() => null}>
      <spriteMaterial map={texture} color={color} transparent opacity={(dark ? 0.55 : 0.4) * strength} depthWrite={false} blending={dark ? AdditiveBlending : NormalBlending} />
    </sprite>
  )
}

/** Whether the pointer is on something. Also tells the scene, so it can hold still meanwhile. */
function useHover(onHover: (on: boolean) => void) {
  const [hover, setHover] = useState(false)
  useEffect(() => { if (!hover) return; onHover(true); return () => onHover(false) }, [hover, onHover])
  return [hover, {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setHover(true) },
    onPointerOut: () => setHover(false),
  }] as const
}

function Node({ node, at, index, selected, still, dark, text, side, onSelect, onHover }: { node: SkillNode; at: Vector3; index: number; selected: boolean; still: boolean; dark: boolean; text: number; side: Side; onSelect: (id: string) => void; onHover: (on: boolean) => void }) {
  const ball = useRef<Group>(null)
  const ring = useRef<Mesh>(null)
  const age = useRef(0)
  const [hover, over] = useHover(onHover)
  useEffect(() => { document.body.style.cursor = hover ? 'pointer' : ''; return () => { document.body.style.cursor = '' } }, [hover])
  const active = selected || hover
  const size = selected ? 1.45 : hover ? 1.25 : 1
  useFrame((_, dt) => {
    if (still) return
    age.current += dt
    if (ball.current) {
      if (age.current > index * 0.05) ball.current.scale.setScalar(MathUtils.damp(ball.current.scale.x, size, 7, dt))
      ball.current.position.y = Math.sin(age.current * 1.3 + index) * 0.04
      if (!node.have) ball.current.rotation.y += dt * 0.8
    }
    ring.current?.scale.setScalar(1 + (age.current % 1.4) * 0.5)
  })
  const color = node.have ? HAVE : LEARN
  return (
    <group position={at}>
      <group ref={ball} scale={still ? size : 0.001}>
        <mesh>
          {node.have ? <sphereGeometry args={[0.24, 40, 40]} /> : <octahedronGeometry args={[0.3]} />}
          <meshPhysicalMaterial color={color} emissive={color} emissiveIntensity={active ? 0.55 : 0.18} roughness={0.22} metalness={0.15} clearcoat={1} clearcoatRoughness={0.12} flatShading={!node.have} />
        </mesh>
        <Halo color={color} size={active ? 1.7 : 1.15} dark={dark} strength={active ? 1.3 : 0.8} />
      </group>
      {/* Easier to point at than the shape itself. It does not bob, so the pointer stays on it. */}
      <mesh {...over} onClick={(e) => { e.stopPropagation(); onSelect(node.id) }}><sphereGeometry args={[0.38, 12, 12]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      {selected && <mesh ref={ring}><torusGeometry args={[0.46, 0.018, 8, 48]} /><meshBasicMaterial color={color} /></mesh>}
      {active && <Label rank={hover ? 4 : 3} tint={color} light={!dark} text={node.label} size={text} position={labelAt(side, node.label, text)} onClick={() => onSelect(node.id)} />}
    </group>
  )
}

/** You: a bright core inside two turning rings. */
function You({ at, label, text, dark, still, onHover }: { at: Vector3; label: Spot; text: number; dark: boolean; still: boolean; onHover: (on: boolean) => void }) {
  const [hover, over] = useHover(onHover)
  const { main, pale } = palette
  const spin = useRef<Group>(null)
  useFrame((_, dt) => { if (spin.current && !still) { spin.current.rotation.y += dt * 0.7; spin.current.rotation.x += dt * 0.25 } })
  return (
    <group position={at}>
      <mesh {...over}><sphereGeometry args={[0.34, 48, 48]} /><meshPhysicalMaterial color={main} emissive={main} emissiveIntensity={0.45} roughness={0.15} clearcoat={1} /></mesh>
      <Halo color={main} size={2.1} dark={dark} />
      <group ref={spin} rotation={[0.5, 0.4, 0]}>
        {[0, Math.PI / 2].map((turn) => <mesh key={turn} rotation={[turn, turn / 3, 0]}><torusGeometry args={[0.52, 0.016, 10, 72]} /><meshStandardMaterial color={pale} emissive={main} emissiveIntensity={0.6} metalness={0.6} roughness={0.25} /></mesh>)}
      </group>
      {hover && <Label rank={4} text="You" tint={main} light={!dark} position={label} size={text} />}
    </group>
  )
}

export const star = new Shape()
for (let i = 0; i < 10; i++) {
  const a = (i / 10) * Math.PI * 2 + Math.PI / 2
  const r = i % 2 ? 0.17 : 0.38
  if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  else star.moveTo(Math.cos(a) * r, Math.sin(a) * r)
}
star.closePath()

/** The goal: a gold star. */
function Goal({ at, label, title, text, dark, still, onHover }: { at: Vector3; label: Spot; title: string; text: number; dark: boolean; still: boolean; onHover: (on: boolean) => void }) {
  const [hover, over] = useHover(onHover)
  const spin = useRef<Mesh>(null)
  // Swings instead of turning round, so it is never seen edge-on.
  useFrame(({ clock }) => { if (spin.current && !still) spin.current.rotation.y = Math.sin(clock.elapsedTime * 0.9) * 0.7 })
  return (
    <group position={at}>
      <mesh ref={spin}>
        <extrudeGeometry args={[star, { depth: 0.1, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.05, bevelSegments: 4 }]} />
        <meshPhysicalMaterial color={GOAL} emissive={GOAL} emissiveIntensity={0.3} metalness={0.55} roughness={0.22} clearcoat={1} />
      </mesh>
      <mesh {...over}><sphereGeometry args={[0.45, 12, 12]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      <Halo color={GOAL} size={2.2} dark={dark} />
      {hover && <Label rank={4} text={title} tint={GOAL} light={!dark} position={label} size={text} />}
    </group>
  )
}

/** What a skill stands on. Wide views get steps down to the floor, narrow ones a floating disc. */
function Platform({ at, color, width, tall, dark }: { at: Vector3; color: string; width: number; tall: boolean; dark: boolean }) {
  const { body } = palette[dark ? 'dark' : 'light']
  if (tall) return (
    <mesh position={[at.x, at.y - 0.3, at.z]}><cylinderGeometry args={[0.36, 0.3, 0.07, 40]} /><meshStandardMaterial color={body} emissive={color} emissiveIntensity={0.3} roughness={0.4} /></mesh>
  )
  const top = at.y - 0.42
  const height = top + 3.1
  return (
    <group position={[at.x, 0, at.z]}>
      <RoundedBox args={[width, height, 0.95]} radius={0.06} smoothness={3} position={[0, top - height / 2, 0]}><meshStandardMaterial color={body} roughness={0.45} metalness={0.2} /></RoundedBox>
      <RoundedBox args={[width, 0.07, 0.95]} radius={0.03} smoothness={2} position={[0, top + 0.02, 0]}><meshStandardMaterial color={color} emissive={color} emissiveIntensity={dark ? 0.55 : 0.2} roughness={0.35} /></RoundedBox>
    </group>
  )
}

/** One stretch of the climb, green once the skill it leads to is yours. */
function Stretch({ curve, from, to, reached, dark }: { curve: CatmullRomCurve3; from: number; to: number; reached: boolean; dark: boolean }) {
  const part = useMemo(() => new CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => curve.getPoint(from + ((to - from) * i) / 8))), [curve, from, to])
  const color = reached ? HAVE : LEARN
  return <mesh><tubeGeometry args={[part, 20, reached ? 0.04 : 0.025, 8]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={dark ? 0.7 : 0.25} transparent opacity={reached ? 0.95 : 0.5} /></mesh>
}

/** A light that runs along the climb. */
function Runner({ curve, dark }: { curve: CatmullRomCurve3; dark: boolean }) {
  const ref = useRef<Group>(null)
  useFrame(({ clock }) => { ref.current?.position.copy(curve.getPoint((clock.elapsedTime * 0.09) % 1)) })
  return <group ref={ref}><mesh><sphereGeometry args={[0.08, 16, 16]} /><meshBasicMaterial color="#fbbf24" /></mesh><Halo color="#fbbf24" size={0.8} dark={dark} /></group>
}

function World({ layout, nodes, goal, selected, onSelect, still, dark }: SkillMapProps & { still: boolean; dark: boolean }) {
  const group = useRef<Group>(null)
  const turning = useRef<Group>(null)
  const drift = useRef(0)
  const pointed = useRef(0)
  const onHover = useCallback((on: boolean) => { pointed.current += on ? 1 : -1 }, [])
  const aspect = useThree((s) => s.size.width / s.size.height)
  const climb = layout === 'climb'
  const { main } = palette
  const narrow = aspect < 1.4
  const tall = climb && narrow
  const count = nodes.length

  const orbit = useMemo(() => (climb ? null : rings(nodes)), [climb, nodes])
  const steps = useMemo(() => (climb ? climbPoints(count + 2, tall) : null), [climb, count, tall])
  const curve = useMemo(() => (steps ? new CatmullRomCurve3(steps) : null), [steps])

  // Rings are seen from higher up in a narrow view, to use its height.
  const lean = climb ? (tall ? 0 : 0.1) : narrow ? 0.85 : 0.55
  const outer = orbit?.circles.at(-1)?.radius ?? 2
  // Fit the width, so nothing is cut off on a phone.
  const fit = climb ? Math.min(1, aspect / (tall ? 0.8 : 2))
    : Math.min(1.3, (aspect * VIEW) / (2 * outer + 1.9), VIEW / (2 * outer * Math.sin(lean) * 1.2 + 1.5))

  const text = Math.min(1.5, 1 / fit) * 1.15

  useFrame(({ pointer }, dt) => {
    if (still || !group.current || !turning.current) return
    if (pointed.current) return // hold still while a name is being read
    drift.current += dt
    const turn = climb ? Math.sin(drift.current * 0.3) * 0.08 + pointer.x * 0.25 : drift.current * 0.1 + pointer.x * 0.8
    turning.current.rotation.y = MathUtils.damp(turning.current.rotation.y, turn, 4, dt)
    group.current.rotation.x = MathUtils.damp(group.current.rotation.x, lean - pointer.y * 0.12, 4, dt)
  })

  // After the turn above, so labels are checked where they are about to be drawn.
  useFrame(({ camera, size }, dt) => {
    if (!group.current) return
    camera.updateMatrixWorld()
    group.current.updateMatrixWorld()
    declutter(group.current, camera as PerspectiveCamera, size.width, size.height, still ? 1 : 1 - Math.exp(-8 * dt))
  })

  const shared = { text, dark, still, onHover }
  return (
    <group ref={group} scale={fit} position={[0, climb ? 0 : 0.35, 0]} rotation={[lean, 0, 0]}>
      <group ref={turning}>
        {orbit && (
          <>
            <You at={new Vector3()} label={[0, 0.85, 0]} {...shared} />
            {orbit.circles.map((c) => (
              <mesh key={c.radius} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[c.radius, 0.012, 6, 128]} /><meshBasicMaterial color={c.have ? HAVE : LEARN} transparent opacity={dark ? 0.4 : 0.55} /></mesh>
            ))}
            {nodes.map((n, i) => selected === n.id && <Line key={n.id} points={[[0, 0, 0], orbit.points[i]]} color={n.have ? HAVE : LEARN} lineWidth={3} transparent opacity={0.8} />)}
            {nodes.map((n, i) => <Node key={n.id} node={n} at={orbit.points[i]} index={i} selected={selected === n.id} side="above" onSelect={onSelect} {...shared} />)}
          </>
        )}
        {steps && curve && (
          <>
            {steps.map((p, i) => <Platform key={i} at={p} tall={tall} dark={dark} width={Math.min(1.3, (11.6 / (count + 1)) * 0.88)} color={i === 0 ? main : i > count ? GOAL : nodes[i - 1].have ? HAVE : LEARN} />)}
            {steps.slice(1).map((_, i) => <Stretch key={i} curve={curve} from={i / (count + 1)} to={(i + 1) / (count + 1)} dark={dark} reached={i < count ? nodes[i].have : nodes.every((n) => n.have)} />)}
            <You at={steps[0]} label={tall ? labelAt('left', 'You', text * 1.5) : [0, 0.85, 0]} {...shared} />
            {nodes.map((n, i) => <Node key={n.id} node={n} at={steps[i + 1]} index={i} selected={selected === n.id} side={tall ? (i % 2 ? 'left' : 'right') : 'above'} onSelect={onSelect} {...shared} />)}
            {goal && <Goal at={steps[count + 1]} title={goal} label={[tall ? -steps[count + 1].x : 0, 0.72, 0]} {...shared} />}
            {!still && <Runner curve={curve} dark={dark} />}
          </>
        )}
      </group>
    </group>
  )
}

export default function SkillScene(props: SkillMapProps) {
  const box = useRef<HTMLDivElement>(null)
  const seen = useInView(box)
  const still = !!useReducedMotion()
  const dark = useThemeStore((s) => s.theme === 'dark')
  return (
    <div ref={box} className="size-full">
      {/* Nothing is drawn while scrolled out of view. Vertical swipes still scroll the page. */}
      <Canvas camera={{ position: [0, 0, 14], fov: 30 }} dpr={[1, 2]} frameloop={!seen ? 'never' : still ? 'demand' : 'always'} style={{ touchAction: 'pan-y' }}>
        <fog attach="fog" args={[palette[dark ? 'dark' : 'light'].bg, 13, 26]} />
        <ambientLight intensity={dark ? 0.5 : 1.1} />
        <directionalLight position={[4, 7, 8]} intensity={dark ? 1.8 : 1.6} />
        <pointLight position={[-7, 2, 4]} intensity={60} color={palette.soft} />
        {/* Reflections, drawn once from these panels. Nothing is downloaded. */}
        <Environment resolution={128}>
          <Lightformer intensity={2.5} position={[0, 5, 3]} rotation-x={-Math.PI / 2} scale={[9, 4, 1]} />
          <Lightformer intensity={1.4} color={palette.pale} position={[-6, 1, 2]} rotation-y={Math.PI / 2} scale={[5, 3, 1]} />
          <Lightformer intensity={1.2} color="#fcd9a5" position={[6, 0, 2]} rotation-y={-Math.PI / 2} scale={[5, 3, 1]} />
        </Environment>
        {!still && <Sparkles count={50} scale={[15, 7, 5]} size={dark ? 2.2 : 3} speed={0.25} opacity={dark ? 0.55 : 0.35} color={dark ? palette.spark : palette.main} />}
        <World {...props} still={still} dark={dark} />
      </Canvas>
    </div>
  )
}
