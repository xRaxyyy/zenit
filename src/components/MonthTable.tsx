import { useId, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import type { YearDay } from '../lib/astro'
import { dayMonth, duration } from '../lib/format'
import { DAY, type DayKey } from '../lib/time'
import { bands, wallClock } from './YearChart'

const EASE = [0.16, 1, 0.3, 1] as const

/** Uitvouwbare tabel met de eerste dag van elke maand; een rij aanwijzen beweegt de grafiek mee. */
export function MonthTable({ days, hover, onHover, onDay }: {
  days: YearDay[]
  hover: number | null
  onHover: (i: number | null) => void
  onDay: (key: DayKey) => void
}) {
  const [open, setOpen] = useState(false)
  const still = useReducedMotion()
  const id = useId()
  const rows = days.map((d, i) => ({ d, i, b: bands(d) })).filter(({ d }) => d.key.endsWith('-01'))
  return (
    <div className="mt-8">
      <button className="fold" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        Per maand
        <span className="font-normal text-muted">de eerste dag van elke maand</span>
        <ChevronDown size={18} className={`ml-auto transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={id}
            className="overflow-hidden"
            initial={{ height: 0 }}
            animate={{ height: 'auto' }}
            exit={{ height: 0 }}
            transition={{ duration: still ? 0 : 0.6, ease: EASE }}
          >
            <table className="months" onPointerLeave={() => onHover(null)}>
              <thead>
                <tr><th>Dag</th><th className="bar-cell"><span className="sr-only">Daglicht op een etmaal</span></th><th>Op</th><th>Onder</th><th>Daglengte</th></tr>
              </thead>
              <tbody>
                {rows.map(({ d, i, b }, r) => (
                  <motion.tr
                    key={r}
                    data-on={hover === i}
                    initial={still ? false : { opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, ease: EASE, delay: 0.08 + r * 0.035 }}
                    onPointerEnter={() => onHover(i)}
                    onClick={() => onDay(d.key)}
                  >
                    <td><button onFocus={() => onHover(i)} onBlur={() => onHover(null)}>{dayMonth(d.key)}</button></td>
                    <td className="bar-cell" aria-hidden>
                      <span className="day-bar">
                        <motion.i
                          style={{ left: `${(b.rise / DAY) * 100}%`, width: `${((b.set - b.rise) / DAY) * 100}%` }}
                          initial={still ? false : { scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: 0.9, ease: EASE, delay: 0.15 + r * 0.045 }}
                        />
                      </span>
                    </td>
                    <td>{wallClock(d.rise)}</td><td>{wallClock(d.set)}</td><td className="font-semibold">{duration(d.dayLength)}</td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
