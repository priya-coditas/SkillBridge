import { Environment, Lightformer, RoundedBox, Sparkles } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useInView, useReducedMotion } from 'framer-motion'
import { useMemo, useRef } from 'react'
import { CatmullRomCurve3, MathUtils, Vector3, type Group } from 'three'
import { palette } from '../../palette'
import { useThemeStore } from '../../store/useThemeStore'
import Label from './Label'
import { GOAL, Halo, HAVE, LEARN, star } from './SkillScene'

export interface BridgeSkill { name: string; have: boolean }

/** How much of the scene the camera sees from top to bottom, at the centre. */
const VIEW = 7.5
const RESUME = new Vector3(-3.35, -0.75, 0)
const STAR = new Vector3(3.1, 1.65, 0)
/** Seconds: when the first plank leaves the resume, the gap between planks, and the flight. */
const START = 0.4
const GAP = 0.2
const FLIGHT = 0.9
/** Seconds: one hop of the light, and its rest at the star. */
const HOP = 0.62
const REST = 2

const plankAt = (i: number, count: number) => {
  const t = count > 1 ? i / (count - 1) : 0.5
  return new Vector3(-1.75 + t * 3.8, -1.55 + t * 2.2 + Math.sin(t * Math.PI) * 0.25, 0)
}

/** A sheet with a photo, a name and lines of text. */
function Resume({ still, dark }: { still: boolean; dark: boolean }) {
  const ref = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!ref.current || still) return
    ref.current.position.y = RESUME.y + Math.sin(clock.elapsedTime * 1.1) * 0.06
    ref.current.rotation.y = 0.4 + Math.sin(clock.elapsedTime * 0.6) * 0.12
  })
  const { main } = palette
  const { ink } = palette[dark ? 'dark' : 'light']
  return (
    <group ref={ref} position={RESUME} rotation={[0, 0.4, 0.04]}>
      <RoundedBox args={[1.6, 2.15, 0.1]} radius={0.05} smoothness={4}><meshPhysicalMaterial color={dark ? '#e4e7fb' : '#ffffff'} roughness={0.35} clearcoat={0.6} /></RoundedBox>
      <mesh position={[-0.48, 0.7, 0.07]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.19, 0.19, 0.06, 36]} /><meshStandardMaterial color={main} emissive={main} emissiveIntensity={0.3} roughness={0.3} /></mesh>
      {/* [x, y, width, colour] of each line on the page */}
      {([[0.2, 0.78, 0.75, main], [0.08, 0.6, 0.5, ink], [0, 0.26, 1.2, ink], [-0.12, 0.06, 0.96, ink], [-0.04, -0.14, 1.12, ink], [-0.36, -0.46, 0.48, HAVE], [0.24, -0.46, 0.48, HAVE], [-0.36, -0.72, 0.48, HAVE]] as const).map(([x, y, width, color]) => (
        <RoundedBox key={`${x},${y}`} args={[width, 0.09, 0.04]} radius={0.018} smoothness={2} position={[x, y, 0.06]}><meshStandardMaterial color={color} roughness={0.5} /></RoundedBox>
      ))}
    </group>
  )
}

/** One skill. It flies out of the resume to its place; one still to learn keeps floating, not yet fixed. */
function Plank({ skill, at, index, still, dark, label }: { skill: BridgeSkill; at: Vector3; index: number; still: boolean; dark: boolean; label: number }) {
  const ref = useRef<Group>(null)
  const age = useRef(0)
  useFrame((_, dt) => {
    if (!ref.current || still) return
    age.current += Math.min(dt, 0.05) // a slow first frame must not skip the flight
    const t = MathUtils.clamp((age.current - START - index * GAP) / FLIGHT, 0, 1)
    const eased = 1 - (1 - t) ** 3
    ref.current.position.lerpVectors(RESUME, at, eased)
    ref.current.position.y += Math.sin(eased * Math.PI) * 1.3
    if (!skill.have) ref.current.position.y += Math.sin(age.current * 1.8 + index) * 0.07 * eased
    ref.current.rotation.x = (1 - eased) * Math.PI * 2
    ref.current.scale.setScalar(Math.max(0.001, eased))
  })
  const color = skill.have ? HAVE : LEARN
  return (
    <group ref={ref} position={at} scale={still ? 1 : 0.001}>
      <RoundedBox args={[0.78, 0.16, 1.15]} radius={0.06} smoothness={4}>
        <meshPhysicalMaterial color={color} emissive={color} emissiveIntensity={dark ? 0.35 : 0.15} roughness={0.22} metalness={0.15} clearcoat={1} transparent={!skill.have} opacity={skill.have ? 1 : 0.6} />
      </RoundedBox>
      {label > 0 && <Label text={skill.name} tint={color} light={!dark} size={label} position={[0.32, -0.42, 0.6]} />}
    </group>
  )
}

/** The goal. It swells when the light arrives. */
function Goal({ still, dark, arrived }: { still: boolean; dark: boolean; arrived: { current: boolean } }) {
  const ref = useRef<Group>(null)
  useFrame(({ clock }, dt) => {
    if (!ref.current || still) return
    ref.current.rotation.y = Math.sin(clock.elapsedTime * 0.9) * 0.6 // never seen edge-on
    ref.current.scale.setScalar(MathUtils.damp(ref.current.scale.x, arrived.current ? 1.95 : 1.55, 6, dt))
  })
  return (
    <group position={STAR}>
      <group ref={ref} scale={1.55}>
        <mesh>
          <extrudeGeometry args={[star, { depth: 0.1, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.05, bevelSegments: 4 }]} />
          <meshPhysicalMaterial color={GOAL} emissive={GOAL} emissiveIntensity={0.3} metalness={0.55} roughness={0.22} clearcoat={1} />
        </mesh>
      </group>
      <Halo color={GOAL} size={2.3} dark={dark} />
    </group>
  )
}

/** A light that hops from the resume, plank by plank, to the star. */
function Hopper({ planks, dark, arrived }: { planks: Vector3[]; dark: boolean; arrived: { current: boolean } }) {
  const ref = useRef<Group>(null)
  const age = useRef(0)
  const stops = useMemo(() => [
    new Vector3(RESUME.x, RESUME.y + 1.25, 0.1),
    ...planks.map((p) => new Vector3(p.x, p.y + 0.26, 0)),
    STAR,
  ], [planks])
  useFrame((_, dt) => {
    if (!ref.current) return
    age.current += Math.min(dt, 0.05)
    const time = age.current - START - planks.length * GAP - FLIGHT // wait for the bridge
    const hops = stops.length - 1
    const step = time < 0 ? -1 : (time % (hops * HOP + REST)) / HOP
    arrived.current = step >= hops
    ref.current.visible = step >= 0 && step < hops
    if (!ref.current.visible) return
    const i = Math.floor(step)
    const t = step - i
    ref.current.position.lerpVectors(stops[i], stops[i + 1], t)
    ref.current.position.y += Math.sin(t * Math.PI) * 0.55
    ref.current.scale.setScalar(Math.min(1, step * 3, (hops - step) * 3))
  })
  return <group ref={ref} visible={false}><mesh><sphereGeometry args={[0.13, 24, 24]} /><meshBasicMaterial color="#fbbf24" /></mesh><Halo color="#fbbf24" size={1.1} dark={dark} /></group>
}

function World({ skills, still, dark }: { skills: BridgeSkill[]; still: boolean; dark: boolean }) {
  const group = useRef<Group>(null)
  const arrived = useRef(false)
  const { main, soft } = palette
  const width = useThree((s) => s.size.width)
  const aspect = useThree((s) => s.size.width / s.size.height)
  const planks = useMemo(() => skills.map((_, i) => plankAt(i, skills.length)), [skills])
  const rails = useMemo(() => [-0.5, 0.5].map((z) => new CatmullRomCurve3([
    new Vector3(RESUME.x + 0.4, RESUME.y - 0.5, -0.5), // behind the sheet
    ...planks.map((p) => new Vector3(p.x, p.y - 0.06, z)),
    STAR,
  ])), [planks])
  const fit = Math.min((aspect * VIEW) / 8.8, VIEW / 5.7)
  useFrame(({ pointer }, dt) => {
    if (!group.current || still) return
    group.current.rotation.y = MathUtils.damp(group.current.rotation.y, -0.12 + pointer.x * 0.25, 4, dt)
    group.current.rotation.x = MathUtils.damp(group.current.rotation.x, 0.2 - pointer.y * 0.14, 4, dt)
  })
  return (
    <group ref={group} scale={fit} rotation={[0.2, -0.12, 0]}>
      <Resume still={still} dark={dark} />
      {rails.map((curve, i) => <mesh key={i}><tubeGeometry args={[curve, 64, 0.022, 8]} /><meshStandardMaterial color={soft} emissive={main} emissiveIntensity={dark ? 0.6 : 0.2} transparent opacity={0.6} /></mesh>)}
      {/* On a phone the names would be too small to read. */}
      {skills.map((s, i) => <Plank key={s.name} skill={s} at={planks[i]} index={i} still={still} dark={dark} label={width < 420 ? 0 : 1.3} />)}
      <Goal still={still} dark={dark} arrived={arrived} />
      {!still && <Hopper planks={planks} dark={dark} arrived={arrived} />}
    </group>
  )
}

/** The welcome scene: skills leave a resume and form a bridge to the goal. */
export default function BridgeScene({ skills, paused = false }: { skills: BridgeSkill[]; paused?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const seen = useInView(box)
  const still = !!useReducedMotion()
  const dark = useThemeStore((s) => s.theme === 'dark')
  return (
    <div ref={box} className="size-full">
      {/* Nothing is drawn while paused or scrolled out of view. Vertical swipes still scroll the page. */}
      <Canvas camera={{ position: [0, 0, 14], fov: 30 }} dpr={[1, 2]} frameloop={!seen || paused ? 'never' : still ? 'demand' : 'always'} style={{ touchAction: 'pan-y' }}>
        <ambientLight intensity={dark ? 0.6 : 1.1} />
        <directionalLight position={[4, 7, 8]} intensity={dark ? 1.8 : 1.6} />
        <pointLight position={[-7, 2, 4]} intensity={60} color={palette.soft} />
        {/* Reflections, drawn once from these panels. Nothing is downloaded. */}
        <Environment resolution={128}>
          <Lightformer intensity={2.5} position={[0, 5, 3]} rotation-x={-Math.PI / 2} scale={[9, 4, 1]} />
          <Lightformer intensity={1.4} color={palette.pale} position={[-6, 1, 2]} rotation-y={Math.PI / 2} scale={[5, 3, 1]} />
        </Environment>
        {!still && <Sparkles count={40} scale={[11, 6, 4]} size={dark ? 2.2 : 3} speed={0.25} opacity={dark ? 0.55 : 0.35} color={dark ? palette.spark : palette.main} />}
        <World skills={skills} still={still} dark={dark} />
      </Canvas>
    </div>
  )
}
