import { useEffect, useMemo, useRef, type PointerEvent, type ReactNode } from 'react'
import { moonLook, moonPosition, sunPosition, type Place, type SunDay } from '../lib/astro'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { clock, degrees, windShort } from '../lib/format'
import { useSize } from '../lib/hooks'
import { drawSky, makeProjection, type Projection } from '../lib/sky'
import { MIN } from '../lib/time'
import { MoonDisc } from './MoonDisc'
import { Reticle } from './Reticle'

interface Sample {
  t: number
  x: number
  y: number
}

function toPath(s: Sample[], w: number) {
  let d = ''
  s.forEach((p, i) => {
    const jump = i === 0 || Math.abs(p.x - s[i - 1].x) > w / 2
    d += `${jump ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`
  })
  return d
}

const WINDS = [0, 45, 90, 135, 180, 225, 270, 315]

interface Props {
  t: number
  tint: number
  place: Place
  sun: SunDay
  onScrub: (t: number) => void
  children: ReactNode
}

export function SkyStage({ t, tint, place, sun, onScrub, children }: Props) {
  const [box, { w, h }] = useSize<HTMLDivElement>()
  const canvas = useRef<HTMLCanvasElement>(null)
  const drag = useRef<Sample[] | null>(null)
  const small = w < 720

  // Bij het scrollen zoomt de hemel in vanaf de horizon en schuift de klok sneller weg.
  const still = useReducedMotion()
  const { scrollY } = useScroll()
  const zoom = useTransform(scrollY, [0, 800], [1, 1.28])
  const lift = useTransform(scrollY, [0, 600], [0, -130])
  const fade = useTransform(scrollY, [120, 460], [1, 0])

  // Kijk naar de kant waar de zon op zijn hoogst staat: zuid, of noord op het zuidelijk halfrond.
  const center = useMemo(() => {
    const az = sunPosition(sun.noon, place).azimuth
    return az > 90 && az < 270 ? 180 : 0
  }, [sun.noon, place])

  const pr: Projection | null = useMemo(
    () => (w ? makeProjection(w, h, small ? 268 : w < 1200 ? 190 : 104, small ? 62 : 84, center, place.lat) : null),
    [w, h, small, center, place.lat],
  )

  const paths = useMemo(() => {
    if (!pr) return null
    const { start, end } = sun.bounds
    const sample = (pos: typeof sunPosition) => {
      const out: Sample[] = []
      for (let x = start; x <= end; x += 2 * MIN) {
        const p = pos(Math.min(x, end - 1000), place)
        out.push({ t: Math.min(x, end - MIN), x: pr.x(p.azimuth), y: pr.y(p.altitude) })
      }
      return out
    }
    const s = sample(sunPosition)
    const m = sample(moonPosition)
    return { sun: s, moon: m, sunD: toPath(s, pr.w), moonD: toPath(m, pr.w) }
  }, [pr, sun.bounds.start, sun.bounds.end, place])

  const sp = sunPosition(t, place)
  const mp = moonPosition(t, place)
  const look = moonLook(t, place)

  useEffect(() => {
    const el = canvas.current
    if (!el || !pr) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const [cw, ch] = [Math.round(pr.w * dpr), Math.round(pr.h * dpr)]
    if (el.width !== cw || el.height !== ch) {
      el.width = cw
      el.height = ch
    }
    const ctx = el.getContext('2d')!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    drawSky(ctx, pr, { t, lat: place.lat, lng: place.lng, tint, sun: sp, labels: !small })
  })

  const grab = (samples: Sample[]) => (e: PointerEvent<SVGGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = samples
  }
  const move = (e: PointerEvent<SVGGElement>) => {
    if (!drag.current || !box.current) return
    // Meet het canvas zelf, dan klopt het ook als de hemel door het scrollen is ingezoomd.
    const r = canvas.current!.getBoundingClientRect()
    const [px, py] = [((e.clientX - r.left) / r.width) * w, ((e.clientY - r.top) / r.height) * h]
    let best = drag.current[0]
    let score = Infinity
    for (const s of drag.current) {
      // Horizontaal weegt zwaarder: je sleept langs de baan, niet er loodrecht op.
      const d = Math.abs(s.x - px) + Math.abs(s.y - py) * 0.15
      if (d < score) [score, best] = [d, s]
    }
    onScrub(best.t)
  }
  const drop = () => (drag.current = null)

  return (
    <div ref={box} id="hemel" className="stage" data-testid="sky">
      <motion.div className="absolute inset-0 origin-bottom" style={{ scale: still ? 1 : zoom }}>
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden />
      {pr && paths && (
        <svg
          width={w}
          height={h}
          className="absolute inset-0 select-none"
          role="img"
          aria-label={`Hemel boven ${place.name}: zon op ${degrees(sp.altitude)}, maan op ${degrees(mp.altitude)} hoogte.`}
        >
          <defs>
            <clipPath id="above"><rect width={w} height={pr.horizon} /></clipPath>
            <clipPath id="below"><rect y={pr.horizon} width={w} height={h - pr.horizon} /></clipPath>
          </defs>

          {[30, 60].filter((a) => a < pr.maxAlt - 4).map((a) => (
            <g key={a}>
              <line x1={small ? 0 : w * 0.34} x2={w - 52} y1={pr.y(a)} y2={pr.y(a)} stroke="#fff" strokeOpacity="0.13" />
              <text x={w - 20} y={pr.y(a) + 4} textAnchor="end" className="sky-label">{a}°</text>
            </g>
          ))}

          <g fill="none" strokeWidth="1.5" strokeLinecap="round">
            <path d={paths.moonD} stroke="var(--color-moon)" strokeOpacity="0.42" strokeDasharray="1 6" clipPath="url(#above)" />
            <path d={paths.moonD} stroke="var(--color-moon)" strokeOpacity="0.2" strokeDasharray="1 6" clipPath="url(#below)" />
            <path d={paths.sunD} stroke="#ffe2ad" strokeOpacity="0.4" clipPath="url(#above)" />
            {/* Het al afgelegde deel van de dag brandt helder na. */}
            <path d={toPath(paths.sun.filter((s) => s.t <= t), w)} stroke="#ffd98f" strokeWidth="2.5" clipPath="url(#above)" />
            <path d={paths.sunD} stroke="#ffe2ad" strokeOpacity="0.24" clipPath="url(#below)" />
          </g>

          <line x2={w} y1={pr.horizon} y2={pr.horizon} stroke="#fff" strokeOpacity="0.55" />
          {Array.from({ length: 36 }, (_, i) => i * 10).map((az) => (
            <line key={az} x1={pr.x(az)} x2={pr.x(az)} y1={pr.horizon} y2={pr.horizon + (az % 90 ? 4 : 8)} stroke="#fff" strokeOpacity="0.45" />
          ))}
          {WINDS.filter((az) => pr.x(az) > 4 && (!small || az % 90 === 0)).map((az) => (
            <text key={az} x={pr.x(az)} y={h - 10} textAnchor="middle" className="sky-label" fontWeight={az % 90 ? 400 : 650}>
              {windShort(az)}
            </text>
          ))}

          {[sun.sunrise, sun.sunset].map((at, i) => {
            if (at == null) return null
            const x = pr.x(sunPosition(at, place).azimuth)
            // Niet door de zon of maan heen schrijven als die net op deze plek onder de horizon staat.
            const tx = x + (i ? 28 : -28)
            const hit = [sp, mp].some((q) => q.altitude < 3 && Math.abs(pr.x(q.azimuth) - tx) < 62)
            if (hit) return null
            return (
              <text key={i} x={x + (i ? 10 : -10)} y={pr.horizon + 20} textAnchor={i ? 'start' : 'end'} className="sky-label" fill="#ffd998">
                {clock(at, place.tz)}
              </text>
            )
          })}

          {tint < -10 && !still && <line className="meteor" x1="0" y1="0" x2="-90" y2="-34" style={{ '--x': `${w * 0.72}px`, '--y': `${pr.horizon * 0.2}px` } as never} />}

          <Reticle box={box} pr={pr} t={t} place={place} starsVisible={tint < -9} bodies={[
            { name: 'Zon', x: pr.x(sp.azimuth), y: pr.y(sp.altitude) },
            { name: 'Maan', x: pr.x(mp.azimuth), y: pr.y(mp.altitude) },
          ].filter((b) => b.y < pr.horizon)} />

          <Body x={pr.x(mp.azimuth)} y={pr.y(mp.altitude)} w={w} r={13} up={mp.altitude >= -0.3} label={`Maan ${degrees(mp.altitude)}`} below={mp.altitude >= 0}
            onPointerDown={grab(paths.moon)} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} testId="moon">
            <MoonDisc look={look} r={13} />
            {/* Bijna-nieuwe maan is als schijf onzichtbaar; een dunne rand houdt hem vindbaar. */}
            <circle r="13" fill="none" stroke="var(--color-moon)" strokeOpacity="0.4" />
          </Body>
          <Body x={pr.x(sp.azimuth)} y={pr.y(sp.altitude)} w={w} r={15} up={sp.altitude >= -0.3} label={`Zon ${degrees(sp.altitude)}`}
            onPointerDown={grab(paths.sun)} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} testId="sun">
            {sp.altitude >= -0.3 ? (
              <><circle r="15" className="pulse" />
              <circle r="15" fill={sp.altitude < 8 ? '#ffd07a' : '#fff1c9'} /></>
            ) : (
              <circle r="14" fill="var(--ground)" stroke="#ffd07a" strokeWidth="1.5" />
            )}
          </Body>
        </svg>
      )}
      </motion.div>
      <motion.div className="pointer-events-none relative" style={still ? undefined : { y: lift, opacity: fade }}>{children}</motion.div>
    </div>
  )
}

interface BodyProps {
  x: number
  y: number
  w: number
  r: number
  up: boolean
  label: string
  below?: boolean
  testId: string
  children: ReactNode
  onPointerDown: (e: PointerEvent<SVGGElement>) => void
  onPointerMove: (e: PointerEvent<SVGGElement>) => void
  onPointerUp: () => void
  onPointerCancel: () => void
}

function Body({ x, y, w, r, up, label, below, testId, children, ...handlers }: BodyProps) {
  const anchor = x < 60 ? 'start' : x > w - 60 ? 'end' : 'middle'
  return (
    <g transform={`translate(${x} ${y})`} className="body" data-testid={testId} {...handlers}>
      <circle r="30" fill="transparent" />
      <circle r={r + 7} className="body-ring" />
      <g opacity={up ? 1 : 0.6}>{children}</g>
      <text y={below ? r + 20 : -r - 11} dx={anchor === 'start' ? -r : anchor === 'end' ? r : 0} textAnchor={anchor} className="sky-label body-label">
        {label}
      </text>
    </g>
  )
}
