import { useEffect, useState, type RefObject } from 'react'
import type { Place } from '../lib/astro'
import { degrees, windShort } from '../lib/format'
import { namedStars, type Projection } from '../lib/sky'

interface Target {
  name: string
  x: number
  y: number
}

/** Richtkruis in de hemel: leest richting en hoogte af en klikt vast op zon, maan of heldere ster. */
export function Reticle({ box, pr, t, place, starsVisible, bodies }: {
  box: RefObject<HTMLDivElement | null>
  pr: Projection
  t: number
  place: Place
  starsVisible: boolean
  bodies: Target[]
}) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null)
  useEffect(() => {
    const el = box.current!
    const move = (e: PointerEvent) => {
      const onUi = (e.target as Element).closest('button, [role=dialog]')
      if (e.pointerType !== 'mouse' || e.buttons || onUi) return setAt(null)
      const r = el.querySelector('canvas')!.getBoundingClientRect()
      setAt({ x: ((e.clientX - r.left) / r.width) * pr.w, y: ((e.clientY - r.top) / r.height) * pr.h })
    }
    const leave = () => setAt(null)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerdown', leave)
    el.addEventListener('pointerleave', leave)
    return () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerdown', leave)
      el.removeEventListener('pointerleave', leave)
    }
  }, [box, pr])

  if (!at || at.y > pr.horizon) return null
  const targets = [...bodies, ...(starsVisible ? namedStars(t, place.lat, place.lng, pr) : [])]
  const lock = targets.find((s) => Math.hypot(s.x - at.x, s.y - at.y) < 26)
  const { x, y } = lock ?? at
  const az = (x / pr.w) * 360 + pr.center - 180
  const alt = Math.max(0, (pr.horizon - y) / (pr.horizon - pr.y(1)))
  const flip = x > pr.w - 190
  const s = lock ? 21 : 13
  return (
    <g pointerEvents="none" data-testid="reticle">
      <g stroke="#fff" strokeOpacity="0.28">
        <line x1={0} x2={x - s - 6} y1={y} y2={y} /><line x1={x + s + 6} x2={pr.w} y1={y} y2={y} />
        <line x1={x} x2={x} y1={0} y2={y - s - 6} /><line x1={x} x2={x} y1={y + s + 6} y2={pr.horizon} />
      </g>
      <g transform={`translate(${x} ${y})`}>
        <g className="reticle" data-lock={!!lock}>
          {[0, 90, 180, 270].map((a) => <path key={a} d="M-13 -6V-13H-6" transform={`rotate(${a})`} />)}
        </g>
      </g>
      <text x={x + (flip ? -32 : 32)} y={y - 16} textAnchor={flip ? 'end' : 'start'} className="sky-label" fontWeight="650">
        {lock?.name ?? ''}
      </text>
      <text x={x + (flip ? -32 : 32)} y={y + 22} textAnchor={flip ? 'end' : 'start'} className="sky-label">
        {degrees(((az % 360) + 360) % 360)} {windShort(az)}, hoogte {degrees(alt)}
      </text>
    </g>
  )
}
