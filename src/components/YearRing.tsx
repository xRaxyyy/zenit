import { useMemo, useRef, type ReactNode } from 'react'
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion'
import type { Season, YearDay } from '../lib/astro'
import { DAY, type DayKey } from '../lib/time'

const MONTHS = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']
const IN = 118
const OUT = 178

/** Het jaar als ring: elke straal is een dag en zijn lengte de daglengte. Draait mee met het scrollen. */
export function YearRing({ days, moments, viewKey, children }: { days: YearDay[]; moments: Season[]; viewKey: DayKey; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const still = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const turn = useSpring(useTransform(scrollYProgress, [0, 0.5, 1], [-150, 0, 70]), { stiffness: 60, damping: 20 })
  const n = days.length
  const point = (i: number, r: number) => {
    const a = (i / n) * 2 * Math.PI
    return [r * Math.sin(a), -r * Math.cos(a)]
  }
  const ray = (i: number, from: number, to: number) => {
    const [[a, b], [c, d]] = [point(i, from), point(i, to)]
    return `M${a.toFixed(1)} ${b.toFixed(1)}L${c.toFixed(1)} ${d.toFixed(1)}`
  }
  const len = (d: YearDay) => IN + (d.dayLength / DAY) * (OUT - IN)
  const rays = useMemo(() => days.map((d, i) => ray(i, IN, Math.max(IN + 0.5, len(d)))).join(''), [days])
  const view = days.findIndex((d) => d.key === viewKey)

  return (
    <div ref={ref} className="year-ring" data-testid="ring">
      <motion.svg viewBox="-200 -200 400 400" className="absolute inset-0 h-full w-full" style={{ rotate: still ? 0 : turn }} aria-hidden>
        <circle r={IN - 5} fill="none" stroke="var(--color-line-strong)" />
        <circle r={OUT} fill="none" stroke="var(--color-line)" />
        <path d={rays} stroke="var(--color-daylight)" strokeWidth="1.1" />
        {MONTHS.map((m, i) => {
          const a = (i + 0.5) * 30
          return <text key={m} transform={`rotate(${a}) translate(0 ${-OUT - 8})`} textAnchor="middle" className="axis">{m}</text>
        })}
        {moments.map((m) => {
          const [x, y] = point(days.findIndex((d) => d.key === m.key), IN - 5)
          return <circle key={m.id} cx={x} cy={y} r="3.5" fill="var(--color-ink)" />
        })}
        {view >= 0 && <path d={ray(view, IN - 14, OUT + 3)} stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />}
      </motion.svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  )
}
