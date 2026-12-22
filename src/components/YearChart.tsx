import { useEffect, useMemo, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { motion, useInView, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import type { Season, YearDay } from '../lib/astro'
import { duration, mediumDate } from '../lib/format'
import { useSize } from '../lib/hooks'
import { DAY, HOUR, MIN, type DayKey } from '../lib/time'

export const wallClock = (x: number | null) => {
  if (x == null) return '–'
  const m = Math.floor(x / MIN)
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

const MONTHS = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']
const NOON = 12 * HOUR

/** Grenzen van daglicht en schemering op één kalenderdag, ook als een grens ontbreekt of na middernacht valt. */
export function bands(d: YearDay) {
  if (d.polar === 'up') return { rise: 0, set: DAY, dawn: 0, dusk: DAY }
  const rise = d.polar ? NOON : (d.rise ?? 0)
  const set = d.polar ? NOON : d.set == null || d.set < rise ? DAY : d.set
  if (d.polar && d.dawn == null) return { rise, set, dawn: NOON, dusk: NOON }
  return {
    rise,
    set,
    dawn: d.dawn == null || d.dawn > rise ? 0 : d.dawn,
    dusk: d.dusk == null || d.dusk < set ? DAY : d.dusk,
  }
}

interface Props {
  days: YearDay[]
  moments: Season[]
  viewKey: DayKey
  todayKey: DayKey
  /** Dag onder de muis; gedeeld met de maandtabel, die hem ook kan zetten. */
  hover: number | null
  onHover: (i: number | null) => void
  onDay: (key: DayKey) => void
}

const READOUT = 64
const TOP = READOUT + 40
const H1 = 300
const GAP = 50
const H2 = 96
const HEIGHT = TOP + H1 + GAP + H2 + 28
const L = 44
const R = 10

export function YearChart({ days, moments, viewKey, todayKey, hover, onHover, onDay }: Props) {
  const [box, { w }] = useSize<HTMLDivElement>()
  const down = useRef<{ x: number; y: number } | null>(null)
  const still = useReducedMotion()
  const seen = useInView(box, { once: true, amount: 0.35 }) || still
  const n = days.length
  const X = (i: number) => L + (i / (n - 1)) * Math.max(0, w - L - R)
  const Y = (v: number) => TOP + H1 - (v / DAY) * H1
  const top2 = TOP + H1 + GAP
  const Y2 = (v: number) => top2 + H2 - (v / DAY) * H2

  const lines = useMemo(() => days.map(bands), [days])
  const shapes = useMemo(() => {
    const step = w < 700 ? 2 : 1
    let day = ''
    let twilight = ''
    lines.forEach((b, i) => {
      if (i % step) return
      const x = X(i).toFixed(1)
      if (b.dusk > b.dawn) twilight += `M${x} ${Y(b.dawn).toFixed(1)}V${Y(b.dusk).toFixed(1)}`
      if (b.set > b.rise) day += `M${x} ${Y(b.rise).toFixed(1)}V${Y(b.set).toFixed(1)}`
    })
    const line = (f: (i: number) => number) => 'M' + lines.map((_, i) => `${X(i).toFixed(1)} ${f(i).toFixed(1)}`).join('L')
    const length = line((i) => Y2(days[i].dayLength))
    return {
      day,
      twilight,
      width: Math.max(0.9, ((w - L - R) / n) * step * 0.52),
      rise: line((i) => Y(lines[i].rise)),
      set: line((i) => Y(lines[i].set)),
      length,
      lengthArea: `${length}L${X(n - 1)} ${Y2(0)}L${X(0)} ${Y2(0)}Z`,
    }
  }, [days, lines, w])

  // De sprongen in de grafiek zijn het verzetten van de klok; benoem ze.
  const shifts = useMemo(() => {
    const out: { i: number; label: string }[] = []
    for (let i = 1; i < n; i++) {
      const [a, b] = [days[i - 1].rise, days[i].rise]
      if (a != null && b != null && Math.abs(b - a) > 40 * MIN && Math.abs(b - a) < 80 * MIN) out.push({ i, label: b > a ? 'zomertijd' : 'wintertijd' })
    }
    return out
  }, [days, n])

  const viewIndex = days.findIndex((d) => d.key === viewKey)
  const shown = hover != null ? Math.min(hover, n - 1) : viewIndex >= 0 ? viewIndex : null
  const d = shown == null ? null : days[shown]
  const today = days.find((q) => q.key === todayKey)

  /* Eén veer stuurt alles: venster, lijn, zoeklicht en de punten, die zo netjes langs de curve glijden. */
  const target = useMotionValue(shown ?? 0)
  const spring = useSpring(target, { stiffness: 420, damping: 38, mass: 0.6 })
  const at = still ? target : spring
  useEffect(() => {
    if (shown != null) target.set(shown)
  }, [shown, target])
  const along = (f: (i: number) => number) => (v: number) => {
    const c = Math.min(n - 1, Math.max(0, v))
    const i = Math.floor(c)
    const j = Math.min(n - 1, i + 1)
    return f(i) + (f(j) - f(i)) * (c - i)
  }
  const cx = useTransform(at, X)
  const riseY = useTransform(at, along((i) => Y(lines[i].rise)))
  const setY = useTransform(at, along((i) => Y(lines[i].set)))
  const lenY = useTransform(at, along((i) => Y2(days[i].dayLength)))
  const card = w < 560 ? 236 : 320
  const cardX = useTransform(at, (v) => Math.min(Math.max(X(v) - card / 2, 0), Math.max(0, w - card)))

  const indexAt = (e: PointerEvent) => {
    const r = box.current!.getBoundingClientRect()
    return Math.min(n - 1, Math.max(0, Math.round(((e.clientX - r.left - L) / (w - L - R)) * (n - 1))))
  }
  const onKey = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, PageUp: 30, PageDown: -30 }[e.key]
    const from = shown ?? 0
    if (step) {
      e.preventDefault()
      onHover(Math.min(n - 1, Math.max(0, from + step)))
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onDay(days[from].key)
    }
  }

  return (
    <figure className="mt-16">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3">
        <h3 className="text-[20px] font-semibold sm:text-[22px]" style={{ fontStretch: '115%' }}>Op en onder, het hele jaar</h3>
        <span className="flex flex-wrap gap-x-5 gap-y-1 text-[14px] text-muted">
          <span className="flex items-center gap-2"><i className="key bg-daylight" />Daglicht</span>
          <span className="flex items-center gap-2"><i className="key bg-twilight" />Burgerlijke schemering</span>
        </span>
      </figcaption>
      <div
        ref={box}
        className="chart"
        data-seen={!!seen}
        data-active={hover != null}
        style={{ height: HEIGHT }}
        data-testid="chart"
        role="slider"
        tabIndex={0}
        aria-label="Dag van het jaar. Pijltjestoetsen om te bladeren, Enter om te bekijken."
        aria-valuemin={1}
        aria-valuemax={n}
        aria-valuenow={(shown ?? 0) + 1}
        aria-valuetext={d ? `${mediumDate(d.key)}: op ${wallClock(d.rise)}, onder ${wallClock(d.set)}, daglengte ${duration(d.dayLength)}` : undefined}
        onKeyDown={onKey}
        onBlur={() => onHover(null)}
        onPointerMove={(e) => onHover(indexAt(e))}
        onPointerLeave={() => onHover(null)}
        onPointerDown={(e) => {
          down.current = { x: e.clientX, y: e.clientY }
          onHover(indexAt(e))
        }}
        onPointerUp={(e) => {
          // Alleen een tik of klik kiest een dag; slepen inspecteert.
          const s = down.current
          down.current = null
          if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 8) onDay(days[indexAt(e)].key)
        }}
      >
        {w > 0 && (
          <svg width={w} height={HEIGHT} className="block" aria-hidden>
            <defs>
              <linearGradient id="beam-fade">
                <stop offset="0" stopColor="#fff" stopOpacity="0" />
                <stop offset="0.5" stopColor="#fff" />
                <stop offset="1" stopColor="#fff" stopOpacity="0" />
              </linearGradient>
              <mask id="beam" maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={HEIGHT}>
                <motion.rect x={-90} y={0} width={180} height={HEIGHT} fill="url(#beam-fade)" style={{ x: cx }} />
              </mask>
            </defs>

            {[0, 6, 12, 18, 24].map((h) => (
              <g key={h}>
                <line x1={L} x2={w - R} y1={Y(h * HOUR)} y2={Y(h * HOUR)} stroke="rgb(255 255 255 / 0.1)" />
                <text x={L - 8} y={Y(h * HOUR) + 4} textAnchor="end" className="axis">{String(h).padStart(2, '0')}:00</text>
              </g>
            ))}

            <g className="wipe" fill="none" strokeWidth={shapes.width}>
              <g className="rays">
                <path d={shapes.twilight} stroke="var(--color-twilight)" />
                <path d={shapes.day} stroke="var(--color-daylight)" />
              </g>
              {shown != null && (
                <g mask="url(#beam)" className="beam">
                  <path d={shapes.twilight} stroke="#8f9fe6" />
                  <path d={shapes.day} stroke="var(--color-sun)" />
                </g>
              )}
              <path d={shapes.rise} className="edge" />
              <path d={shapes.set} className="edge" />
            </g>

            {[0, 12, 24].map((h) => (
              <g key={h}>
                <line x1={L} x2={w - R} y1={Y2(h * HOUR)} y2={Y2(h * HOUR)} stroke="rgb(255 255 255 / 0.1)" />
                <text x={L - 8} y={Y2(h * HOUR) + 4} textAnchor="end" className="axis">{h}</text>
              </g>
            ))}
            <g className="wipe">
              <path d={shapes.lengthArea} fill="var(--color-daylight)" fillOpacity="0.12" />
              {shown != null && <path d={shapes.lengthArea} fill="var(--color-sun)" fillOpacity="0.4" mask="url(#beam)" className="beam" />}
              <path d={shapes.length} className="edge" />
            </g>

            {shown != null && (
              <motion.line x1={0} x2={0} y1={READOUT} y2={top2 + H2} stroke="#fff" strokeWidth="1.5" style={{ x: cx }} />
            )}

            <text x={L} y={top2 - 14} className="axis-title halo">Daglengte in uren</text>
            {moments.map((m) => {
              const x = X(days.findIndex((q) => q.key === m.key))
              return (
                <g key={m.id}>
                  <line x1={x} x2={x} y1={TOP - 8} y2={TOP} stroke="var(--color-ink)" />
                  <text x={Math.min(x, w - R - 18)} y={TOP - 14} textAnchor="middle" className="axis halo">
                    {Number(m.key.slice(8))} {MONTHS[Number(m.key.slice(5, 7)) - 1]}
                  </text>
                </g>
              )
            })}
            {shifts.map(({ i, label }) => (
              <text key={i} x={X(i)} y={Y(0) - 10} textAnchor="middle" className="axis halo">{label}</text>
            ))}
            {MONTHS.map((m, i) => {
              if (w < 560 && i % 2) return null
              const from = days.findIndex((q) => Number(q.key.slice(5, 7)) === i + 1)
              const on = d != null && Number(d.key.slice(5, 7)) === i + 1
              return <text key={m} x={X(from + 15)} y={HEIGHT - 8} textAnchor="middle" className="axis" data-on={on}>{m}</text>
            })}

            {d && (
              <>
                {d.rise != null && <motion.g style={{ x: cx, y: riseY }}><circle r="5" className="dot" /></motion.g>}
                {d.set != null && <motion.g style={{ x: cx, y: setY }}><circle r="5" className="dot" /></motion.g>}
                <motion.g style={{ x: cx, y: lenY }}><circle r="5" className="dot" /></motion.g>
              </>
            )}
          </svg>
        )}
        {d && w > 0 && (
          <motion.div className="readout" data-testid="tooltip" style={{ x: cardX, width: card }}>
            <span className="font-semibold">{d.key === todayKey ? 'vandaag' : mediumDate(d.key)}</span>
            <span className="text-right font-semibold">{duration(d.dayLength)}</span>
            <span className="text-muted">{d.polar === 'up' ? 'zon blijft op' : d.polar === 'down' ? 'zon blijft onder' : `${wallClock(d.rise)} – ${wallClock(d.set)}`}</span>
            <span className="text-right text-muted">
              {d.key === todayKey || !today ? 'daglicht' : `${duration(Math.abs(d.dayLength - today.dayLength))} ${d.dayLength >= today.dayLength ? 'langer' : 'korter'}${w < 560 ? '' : ' dan vandaag'}`}
            </span>
          </motion.div>
        )}
      </div>
    </figure>
  )
}
