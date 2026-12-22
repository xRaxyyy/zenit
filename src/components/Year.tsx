import { useMemo, useState } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { nextSolstice, seasons, type Place, type YearDay } from '../lib/astro'
import { clock, countdown, dayMonth, duration } from '../lib/format'
import { type DayKey } from '../lib/time'
import { motion, useReducedMotion } from 'framer-motion'
import { ScrollHeading } from './Hud'
import { MonthTable } from './MonthTable'
import { YearChart } from './YearChart'
import { YearRing } from './YearRing'

interface Props {
  now: number
  place: Place
  year: number
  days: YearDay[]
  viewKey: DayKey
  todayKey: DayKey
  onYear: (y: number) => void
  onDay: (key: DayKey) => void
}

export function Year({ now, place, year, days, viewKey, todayKey, onYear, onDay }: Props) {
  const moments = useMemo(() => seasons(year, place), [year, place])
  const nowMinute = Math.floor(now / 60000)
  const next = useMemo(() => nextSolstice(now, place), [nowMinute, place])
  const left = countdown(next.at - now)
  const still = useReducedMotion()
  const [hover, setHover] = useState<number | null>(null)

  return (
    <section className="wrap pb-16 pt-16 sm:pt-24" aria-labelledby="jaar">
      <div className="flex flex-col justify-between gap-x-10 gap-y-10 lg:flex-row lg:items-start">
        <div>
          <ScrollHeading id="jaar">Nog tot de {next.id === 'zomer' ? 'langste' : 'kortste'} dag</ScrollHeading>
          <p className="mt-3 flex flex-wrap items-baseline gap-x-4 tabular-nums" data-testid="countdown">
            <span className="count">{left.days} {left.days === 1 ? 'dag' : 'dagen'}</span>
            <span className="count text-muted">{left.clock}</span>
          </p>
          <p className="mt-2 text-[15px] text-muted">
            {next.title}: {dayMonth(next.key)} {next.key.slice(0, 4)} om {clock(next.at, place.tz)}
          </p>
        </div>
        <YearRing days={days} moments={moments} viewKey={viewKey}>
        <div className="flex items-center gap-1" role="group" aria-label="Jaar kiezen">
          <button className="icon-btn" onClick={() => onYear(year - 1)} disabled={year <= 1950} aria-label="Vorig jaar"><ChevronLeft size={18} /></button>
          <span className="w-14 text-center text-[20px] font-semibold tabular-nums" aria-live="polite" data-testid="year">{year}</span>
          <button className="icon-btn" onClick={() => onYear(year + 1)} disabled={year >= 2100} aria-label="Volgend jaar"><ChevronRight size={18} /></button>
        </div>
        </YearRing>
      </div>

      <ul className="moments">
        {moments.map((m, i) => (
          <motion.li
            key={m.id}
            initial={still ? false : { opacity: 0, y: 50 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: i * 0.08 }}
          >
            <button className="moment" onClick={() => onDay(m.key)} title="Bekijk op de horizon">
              <span className="flex items-center justify-between text-[15px] font-semibold">
                {m.title}<ArrowUpRight size={16} className="row-go" />
              </span>
              <span className="moment-date">{dayMonth(m.key)}</span>
              <span className="text-[14px] text-muted tabular-nums">om {clock(m.at, place.tz)}, daglengte {duration(m.dayLength)}</span>
              <span className="text-[14px] text-muted">{m.note}</span>
            </button>
          </motion.li>
        ))}
      </ul>

      <YearChart days={days} moments={moments} viewKey={viewKey} todayKey={todayKey} hover={hover} onHover={setHover} onDay={onDay} />
      <MonthTable days={days} hover={hover} onHover={setHover} onDay={onDay} />
    </section>
  )
}
