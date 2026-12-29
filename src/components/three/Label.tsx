import { useEffect, useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'

const FONT = '600 38px system-ui, sans-serif'
const SHARP = 2

// Drawn to a canvas so labels live in the scene: no extra React roots, no font download.
// `tint` adds a coloured outline; `light` is for light backgrounds.
export default function Label({ text, position, onClick, size = 1, rank = 0, tint, light = false }: { rank?: number; text: string; position: [number, number, number]; onClick?: () => void; size?: number; tint?: string; light?: boolean }) {
  const { texture, width } = useMemo(() => {
    const canvas = document.createElement('canvas')
    const g = canvas.getContext('2d')!
    g.font = FONT
    const w = Math.ceil(g.measureText(text).width) + 48
    canvas.width = w * SHARP
    canvas.height = 80 * SHARP
    g.scale(SHARP, SHARP)
    g.font = FONT // resizing the canvas resets it
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = light ? 'rgba(255, 255, 255, 0.94)' : 'rgba(18, 21, 37, 0.9)'
    g.beginPath()
    g.roundRect(3, 8, w - 6, 64, 32)
    g.fill()
    if (tint) {
      g.strokeStyle = tint
      g.lineWidth = 3
      g.stroke()
    }
    g.fillStyle = light ? '#141728' : '#ffffff'
    g.fillText(text, w / 2, 42)
    const t = new CanvasTexture(canvas)
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 4
    return { texture: t, width: w }
  }, [text, tint, light])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <sprite renderOrder={10} userData={{ label: true, rank }} position={position} scale={[(2.4 * size * width) / 512, 0.375 * size, 1]} onClick={onClick && ((e) => { if (!e.object.visible) return; e.stopPropagation(); onClick() })}>
      <spriteMaterial map={texture} depthTest={false} toneMapped={false} fog={false} />
    </sprite>
  )
}
