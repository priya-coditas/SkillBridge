import { RoundedBox, Sparkles } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CatmullRomCurve3, MathUtils, TubeGeometry, Vector3, type Group } from 'three'
import { palette } from '../../palette'
import { useThemeStore } from '../../store/useThemeStore'
import Label from './Label'
import { GOAL, Halo, star } from './SkillScene'

export interface JourneySceneProps { labels: string[]; step: number; onStep: (step: number) => void }

/** How much of the scene the camera sees from top to bottom, at the centre. */
const VIEW = 5.4
/** The width all the stops need. A narrower view follows the light instead. */
const WIDTH = 11.4
const LIGHT = '#fbbf24'
const SEGMENTS = 160
const RADIAL = 10

/** What stands on each stop: a resume, a target, a badge, and steps up to a star. */
function Shape({ index, color, line }: { index: number; color: string; line: string }) {
  const paint = <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.2} roughness={0.35} />
  if (index === 0) return (
    <>
      <RoundedBox args={[0.95, 1.25, 0.09]} radius={0.04}><meshStandardMaterial color="#ffffff" roughness={0.4} /></RoundedBox>
      <mesh position={[-0.26, 0.38, 0.06]}><sphereGeometry args={[0.12, 24, 16]} />{paint}</mesh>
      {([[0.14, 0.4, 0.4], [0, 0.1, 0.7], [-0.08, -0.1, 0.54], [0, -0.3, 0.7]] as const).map(([x, y, w]) => <mesh key={y} position={[x, y, 0.06]}><boxGeometry args={[w, 0.07, 0.03]} />{y > 0.2 ? paint : <meshStandardMaterial color={line} />}</mesh>)}
    </>
  )
  if (index === 1) return (
    <>
      {[0.6, 0.36].map((r) => <mesh key={r}><torusGeometry args={[r, 0.075, 16, 48]} />{paint}</mesh>)}
      <mesh><sphereGeometry args={[0.15, 24, 24]} /><meshStandardMaterial color={GOAL} emissive={GOAL} emissiveIntensity={0.4} /></mesh>
    </>
  )
  if (index === 2) return (
    <>
      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.6, 0.6, 0.14, 12]} />{paint}</mesh>
      <mesh position={[-0.2, -0.08, 0.11]} rotation={[0, 0, -Math.PI / 4]}><boxGeometry args={[0.32, 0.11, 0.08]} /><meshStandardMaterial color="#ffffff" /></mesh>
      <mesh position={[0.1, 0.01, 0.11]} rotation={[0, 0, Math.PI / 4]}><boxGeometry args={[0.56, 0.11, 0.08]} /><meshStandardMaterial color="#ffffff" /></mesh>
    </>
  )
  return (
    <>
      {[0, 1, 2].map((i) => <mesh key={i} position={[-0.42 + i * 0.42, -0.45 + i * 0.12, 0]}><boxGeometry args={[0.38, 0.24 + i * 0.24, 0.4]} />{paint}</mesh>)}
      <mesh position={[0.42, 0.5, 0]} scale={0.62}><extrudeGeometry args={[star, { depth: 0.1, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.05, bevelSegments: 3 }]} /><meshStandardMaterial color={GOAL} emissive={GOAL} emissiveIntensity={0.4} /></mesh>
    </>
  )
}

/** One page of the app. It grows when the light is there, and can be clicked. */
function Stop({ at, active, reached, still, dark, onSelect, children }: { at: Vector3; active: boolean; reached: boolean; still: boolean; dark: boolean; onSelect: () => void; children: ReactNode }) {
  const ref = useRef<Group>(null)
  const [hover, setHover] = useState(false)
  useEffect(() => {
    if (!hover) return
    document.body.style.cursor = 'pointer'
    return () => { document.body.style.cursor = '' }
  }, [hover])
  useFrame(({ clock }, dt) => {
    if (!ref.current) return
    const size = active ? 1.2 : hover ? 1.05 : 0.85
    if (still) { ref.current.scale.setScalar(size); return }
    ref.current.scale.setScalar(MathUtils.damp(ref.current.scale.x, size, 7, dt))
    ref.current.position.y = 1.2 + Math.sin(clock.elapsedTime * 1.4 + at.x) * 0.05
    ref.current.rotation.y = MathUtils.damp(ref.current.rotation.y, active ? Math.sin(clock.elapsedTime * 1.2) * 0.45 : 0.3, 5, dt)
  })
  const color = reached ? palette.main : palette[dark ? 'dark' : 'light'].body
  return (
    <group position={at} onClick={(e) => { e.stopPropagation(); onSelect() }} onPointerOver={(e) => { e.stopPropagation(); setHover(true) }} onPointerOut={() => setHover(false)}>
      {/* Never drawn, but it takes clicks, so the gaps in and under the shape work too. */}
      <mesh visible={false} position={[0, 0.9, 0]}><boxGeometry args={[1.7, 2.1, 0.8]} /></mesh>
      <mesh><cylinderGeometry args={[0.5, 0.58, 0.14, 40]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={active ? 0.6 : 0.15} roughness={0.4} /></mesh>
      <group ref={ref} position={[0, 1.2, 0]} scale={0.85}>{children}</group>
    </group>
  )
}

function World({ labels, step, onStep, still, dark }: JourneySceneProps & { still: boolean; dark: boolean }) {
  const world = useRef<Group>(null)
  const light = useRef<Group>(null)
  const travelled = useRef(0)
  const invalidate = useThree((s) => s.invalidate)
  const narrow = useThree((s) => s.size.width < 420)
  const { ink } = palette[dark ? 'dark' : 'light']

  const { stops, curve, marks, road, trail } = useMemo(() => {
    const last = labels.length - 1
    const stops = labels.map((_, i) => new Vector3(-4.2 + (i / last) * 8.4, i % 2 ? -0.55 : -1.35, 0))
    const curve = new CatmullRomCurve3(stops)
    // How far along the road each stop is, from 0 to 1.
    const lengths = curve.getLengths(last * 60)
    const marks = stops.map((_, i) => lengths[i * 60] / lengths[last * 60])
    return { stops, curve, marks, road: new TubeGeometry(curve, SEGMENTS, 0.05, RADIAL), trail: new TubeGeometry(curve, SEGMENTS, 0.075, RADIAL) }
  }, [labels])
  useEffect(() => () => { road.dispose(); trail.dispose() }, [road, trail])
  useEffect(() => { invalidate() }, [step, invalidate])

  useFrame(({ pointer, size }, delta) => {
    if (!world.current || !light.current) return
    const dt = Math.min(delta, 0.05) // a slow first frame must not skip the trip
    const move = (from: number, to: number, speed: number) => (still ? to : MathUtils.damp(from, to, speed, dt))

    const u = (travelled.current = MathUtils.clamp(move(travelled.current, marks[step], 2.6), 0, 1))
    curve.getPointAt(u, light.current.position)
    // It hops from stop to stop and lands on each one.
    const next = Math.max(1, marks.findIndex((m) => m >= u))
    const part = (u - marks[next - 1]) / (marks[next] - marks[next - 1])
    light.current.position.y += 0.2 + Math.sin(part * Math.PI) * 0.8
    light.current.position.z = 0.65
    trail.setDrawRange(0, Math.round(u * SEGMENTS) * RADIAL * 6)

    const visible = (size.width / size.height) * VIEW
    const fit = MathUtils.clamp(visible / WIDTH, 0.8, 1.1)
    const room = Math.max(0, (WIDTH * fit - visible) / 2)
    world.current.scale.setScalar(fit)
    world.current.position.x = move(world.current.position.x, MathUtils.clamp(-stops[step].x * fit, -room, room), 3)
    if (still) return
    world.current.rotation.y = move(world.current.rotation.y, pointer.x * 0.16, 4)
    world.current.rotation.x = move(world.current.rotation.x, 0.12 - pointer.y * 0.1, 4)
  })

  return (
    <group ref={world} rotation={[0.12, 0, 0]}>
      <mesh geometry={road}><meshStandardMaterial color={ink} transparent opacity={0.45} /></mesh>
      <mesh geometry={trail}><meshStandardMaterial color={palette.soft} emissive={palette.main} emissiveIntensity={0.8} /></mesh>
      {stops.map((at, i) => (
        <group key={labels[i]}>
          <Stop at={at} active={i === step} reached={i <= step} still={still} dark={dark} onSelect={() => onStep(i)}>
            <Shape index={i} color={i <= step ? palette.main : ink} line={palette.light.ink} />
          </Stop>
          <Label text={labels[i]} light={!dark} tint={i === step ? palette.soft : undefined} size={narrow ? 1.7 : 1.15} position={[at.x, at.y - 0.5, 0.6]} onClick={() => onStep(i)} />
        </group>
      ))}
      <group ref={light}>
        <mesh><sphereGeometry args={[0.14, 24, 24]} /><meshBasicMaterial color={LIGHT} /></mesh>
        <Halo color={LIGHT} size={1.3} dark={dark} />
      </group>
    </group>
  )
}

/** The way through the app: a light travels from page to page. */
export default function JourneyScene(props: JourneySceneProps) {
  const still = !!useReducedMotion()
  const dark = useThemeStore((s) => s.theme === 'dark')
  return (
    <Canvas camera={{ position: [0, 0, VIEW / 2 / Math.tan(MathUtils.degToRad(15))], fov: 30 }} dpr={[1, 2]} frameloop={still ? 'demand' : 'always'} style={{ touchAction: 'pan-y' }}>
      <ambientLight intensity={dark ? 1 : 1.5} />
      <directionalLight position={[3, 6, 8]} intensity={2} />
      <pointLight position={[-6, 2, 4]} intensity={40} color={palette.soft} />
      {!still && <Sparkles count={35} scale={[11, 5, 3]} size={2.4} speed={0.25} opacity={0.4} color={dark ? palette.spark : palette.main} />}
      <World {...props} still={still} dark={dark} />
    </Canvas>
  )
}
