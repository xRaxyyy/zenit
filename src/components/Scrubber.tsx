import { useMemo } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import { skyPhase, sunPosition, type Place, type SunDay } from '../lib/astro'
import { clock, mediumDate } from '../lib/format'
import { skyPalette } from '../lib/sky'
import { HOUR, zoned } from '../lib/time'

interface Props {
  t: number
  now: number
  live: boolean
  sun: SunDay
  place: Place
  onScrub: (t: number) => void
  onDay: (delta: number) => void
  onNow: () => void
}

export function Scrubber({ t, now, live, sun, place, onScrub, onDay, onNow }: Props) {
  const { start, end } = sun.bounds
  const len = end - start
  const pct = (x: number) => ((x - start) / len) * 100

  // De balk is de dag zelf: de kleur van de lucht op elk moment.
  const track = useMemo(() => {
    const stops = Array.from({ length: 97 }, (_, i) => {
      const alt = sunPosition(start + (len * i) / 96, place).altitude
      const p = skyPalette(alt)
      return `${alt > -9 && alt < 6 ? p.horizon : p.mid} ${((i / 96) * 100).toFixed(2)}%`
    })
    return `linear-gradient(90deg, ${stops.join(',')})`
  }, [start, len, place])

  const hours = [0, 3, 6, 9, 12, 15, 18, 21, 24]
  const phase = skyPhase(sunPosition(t, place).altitude)

  return (
    <section aria-label="Tijdschuif" className="wrap pt-5">
      <div className="mb-3 flex h-10 items-center gap-1">
        <button className="icon-btn" onClick={() => onDay(-1)} aria-label="Vorige dag"><ChevronLeft size={18} /></button>
        <button className="icon-btn" onClick={() => onDay(1)} aria-label="Volgende dag"><ChevronRight size={18} /></button>
        <p className="ml-2 min-w-0 truncate text-[15px]">
          <span className="font-semibold">{mediumDate(sun.key)}</span>
          <span className="hidden text-muted sm:inline">, {phase}</span>
        </p>
        <AnimatePresence>
          {!live && (
            <motion.button
              className="btn-now ml-auto"
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 8 }}
              transition={{ duration: 0.2 }}
              onClick={onNow}
            >
              <RotateCcw size={15} /> Terug naar nu
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      <div className="scrub">
        <div className="scrub-track" style={{ background: track }} />
        {[sun.sunrise, sun.sunset].map((x, i) => x != null && <i key={i} className="scrub-tick" style={{ left: `${pct(x)}%` }} />)}
        {!live && now >= start && now < end && <i className="scrub-now" style={{ left: `${pct(now)}%` }} />}
        <input
          type="range"
          min={0}
          max={Math.round(len / 1000) - 60}
          step={60}
          value={Math.floor((t - start) / 1000)}
          onChange={(e) => onScrub(start + Number(e.target.value) * 1000)}
          aria-label="Tijd van de dag"
          aria-valuetext={`${clock(t, place.tz)}, ${phase}`}
        />
        <div className="scrub-thumb" style={{ left: `${pct(t)}%` }}><span>{clock(t, place.tz)}</span></div>
      </div>
      <div className="relative mt-2 h-5 text-[12px] text-muted tabular-nums" aria-hidden>
        {hours.map((h) => (
          <span
            key={h}
            className={`absolute ${h === 0 ? '' : h === 24 ? '-translate-x-full' : '-translate-x-1/2'} ${h % 6 ? 'hidden sm:block' : ''}`}
            style={{ left: `${h === 24 ? 100 : pct(zoned(sun.key, h * HOUR, place.tz))}%` }}
          >
            {String(h).padStart(2, '0')}:00
          </span>
        ))}
      </div>
    </section>
  )
}
