import { useMemo } from 'react'
import { ArrowDown, ArrowUp, ArrowUpRight, Moon, Sun, Sunrise, Sunset, type LucideIcon } from 'lucide-react'
import {
  moonLook, moonPosition, nextMoonPhase, sunDay, sunPosition, type MoonDay, type Place, type SunDay, type YearDay,
} from '../lib/astro'
import { clock, dayMonth, degrees, duration, signedDelta, wind, windShort } from '../lib/format'
import { DAY, dayKey, shiftDay } from '../lib/time'
import { Decode, Panel, ScrollHeading } from './Hud'
import { MoonDisc } from './MoonDisc'

interface Props {
  t: number
  isToday: boolean
  place: Place
  sun: SunDay
  moon: MoonDay
  year: YearDay[]
  onJump: (t: number) => void
}

export function Today(p: Props) {
  return (
    <section className="wrap pt-12 sm:pt-16" aria-labelledby="dag">
      <ScrollHeading id="dag">{p.isToday ? 'Vandaag' : dayMonth(p.sun.key)}</ScrollHeading>
      <div className="mt-6 grid gap-3 md:grid-cols-12 md:gap-4">
        <SunTimes {...p} />
        <DayLength {...p} />
        <SunNow {...p} />
        <MoonNow {...p} />
      </div>
    </section>
  )
}

function SunTimes({ sun, place, t, onJump }: Props) {
  const c = (x: number | null) => clock(x, place.tz)
  const range = (r: [number, number] | null) => (r ? `${c(r[0])}–${c(r[1])}` : '–')
  const rows: { icon: LucideIcon; label: string; value: string; at: number | null; until?: number | null }[] = [
    { icon: Sunrise, label: 'Zonsopkomst', value: c(sun.sunrise), at: sun.sunrise },
    { icon: Sun, label: 'Gouden uur, ochtend', value: range(sun.goldenMorning), at: sun.goldenMorning?.[0] ?? null, until: sun.goldenMorning?.[1] },
    { icon: ArrowUp, label: 'Hoogste punt', value: c(sun.noon), at: sun.noon },
    { icon: Sun, label: 'Gouden uur, avond', value: range(sun.goldenEvening), at: sun.goldenEvening?.[0] ?? null, until: sun.goldenEvening?.[1] },
    { icon: Sunset, label: 'Zonsondergang', value: c(sun.sunset), at: sun.sunset },
  ]
  return (
    <Panel title="Zonnetijden" className="md:col-span-7">
      {sun.polar && (
        <p className="mb-2 text-[14px] text-muted">
          {sun.polar === 'up' ? 'Pooldag: de zon gaat vandaag niet onder.' : 'Poolnacht: de zon komt vandaag niet op.'}
        </p>
      )}
      <ul className="-mx-3 -mb-2">
        {rows.map(({ icon: Icon, label, value, at, until }) => (
          <li key={label}>
            <button
              className="row"
              disabled={at == null}
              data-past={(until ?? at ?? 0) < t}
              onClick={() => at != null && onJump(at)}
              title={at == null ? undefined : 'Bekijk op de horizon'}
            >
              <Icon size={18} className="row-icon" strokeWidth={1.75} />
              <span>{label}</span>
              <span className="row-value">{value}</span>
              <ArrowUpRight size={15} className="row-go" />
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

function DayLength({ sun, place, year, isToday }: Props) {
  const diff = useMemo(() => sun.dayLength - sunDay(shiftDay(sun.key, -1), place).dayLength, [sun, place])
  const all = year.map((d) => d.dayLength)
  const [min, max] = [Math.min(...all), Math.max(...all)]
  const pos = max > min ? Math.min(100, Math.max(0, ((sun.dayLength - min) / (max - min)) * 100)) : 50
  const Icon = diff >= 0 ? ArrowUp : ArrowDown
  return (
    <Panel title="Daglengte" className="md:col-span-5" inner="flex flex-col" order={1}>
      <p className="figure" data-testid="day-length"><Decode text={duration(sun.dayLength)} /></p>
      <p className="mt-2 flex items-center gap-1.5 text-[15px]">
        {Math.abs(diff) >= 500 && <Icon size={16} className="text-sun" />}
        <span className="font-semibold tabular-nums" data-testid="day-delta">{signedDelta(diff)}</span>
        <span className="text-muted">vergeleken met {isToday ? 'gisteren' : 'de dag ervoor'}</span>
      </p>
      <div className="mt-auto pt-8">
        <div className="gauge"><i style={{ left: `${pos}%` }} /></div>
        <div className="mt-2.5 flex justify-between text-[13px] text-muted tabular-nums">
          <span>kortste {duration(min)}</span>
          <span>langste {duration(max)}</span>
        </div>
      </div>
    </Panel>
  )
}

function SunNow({ t, place, sun }: Props) {
  const pos = sunPosition(t, place)
  const R = 58
  const at = (az: number, alt: number) => {
    const r = (R * (90 - Math.max(0, alt))) / 90
    return [r * Math.sin((az * Math.PI) / 180), -r * Math.cos((az * Math.PI) / 180)]
  }
  const [x, y] = at(pos.azimuth, pos.altitude)
  const track = useMemo(() => {
    let d = ''
    for (let s = sun.bounds.start; s <= sun.bounds.end; s += DAY / 144) {
      const q = sunPosition(s, place)
      if (q.altitude < 0) {
        if (d && !d.endsWith(' ')) d += ' '
        continue
      }
      const [a, b] = at(q.azimuth, q.altitude)
      d += `${!d || d.endsWith(' ') ? 'M' : 'L'}${a.toFixed(1)},${b.toFixed(1)}`
    }
    return d
  }, [sun, place])
  const up = pos.altitude >= -0.3
  return (
    <Panel title="Stand van de zon" className="md:col-span-5">
      <div className="flex items-center gap-6 md:gap-4 lg:gap-6">
        <svg viewBox="-76 -76 152 152" className="dial w-36 md:w-32 lg:w-36 shrink-0" role="img" aria-label={`Kompas: zon in het ${wind(pos.azimuth)}`}>
          <circle r={R} fill="rgb(255 255 255 / 0.03)" stroke="var(--color-line-strong)" />
          <circle r={(R * 2) / 3} fill="none" stroke="var(--color-line)" />
          <circle r={R / 3} fill="none" stroke="var(--color-line)" />
          <path className="sweep" d={`M0 0V${-R}A${R} ${R} 0 0 1 ${R * 0.5} ${-R * 0.866}Z`} />
          {Array.from({ length: 24 }, (_, i) => (
            <line key={i} y1={-R} y2={-R + (i % 6 ? 3 : 6)} stroke="var(--color-muted)" strokeOpacity="0.7" transform={`rotate(${i * 15})`} />
          ))}
          {(['N', 'O', 'Z', 'W'] as const).map((n, i) => {
            const a = (i * Math.PI) / 2
            return <text key={n} x={68 * Math.sin(a)} y={-68 * Math.cos(a) + 4} textAnchor="middle" className="dial-label">{n}</text>
          })}
          <path d={track} fill="none" stroke="var(--color-sun)" strokeOpacity="0.45" strokeWidth="1.5" />
          <line x2={x} y2={y} stroke="var(--color-sun)" strokeOpacity={up ? 0.9 : 0.4} />
          <circle cx={x} cy={y} r="5.5" fill={up ? 'var(--color-sun)' : 'var(--panel)'} stroke="var(--color-sun)" strokeWidth="1.5" />
        </svg>
        <dl className="grid gap-4">
          <div>
            <dt className="text-[14px] text-muted">Hoogte</dt>
            <dd className="stat" data-testid="altitude">{degrees(pos.altitude)}</dd>
          </div>
          <div>
            <dt className="text-[14px] text-muted">Azimut</dt>
            <dd className="stat whitespace-nowrap">{degrees(pos.azimuth)} <span className="text-muted">{windShort(pos.azimuth)}</span></dd>
          </div>
        </dl>
      </div>
      <p className="mt-4 text-[14px] text-muted">
        {up ? `De zon staat in het ${wind(pos.azimuth)}.` : `De zon staat onder de horizon, in het ${wind(pos.azimuth)}.`}
      </p>
    </Panel>
  )
}

function MoonNow({ t, place, moon, sun }: Props) {
  const look = moonLook(t, place)
  const pos = moonPosition(t, place)
  const [full, fresh] = useMemo(() => [nextMoonPhase(sun.bounds.start, 0.5), nextMoonPhase(sun.bounds.start, 0)], [sun.bounds.start])
  const event = (x: number | null) => (x != null ? clock(x, place.tz) : moon.always === 'up' ? 'hele dag op' : moon.always === 'down' ? 'niet op' : 'niet vandaag')
  const items = [
    ['Maansopkomst', event(moon.rise)],
    ['Maansondergang', event(moon.set)],
    ['Volle maan', dayMonth(dayKey(full, place.tz))],
    ['Nieuwe maan', dayMonth(dayKey(fresh, place.tz))],
  ]
  return (
    <Panel title="Maan" order={1} className="md:col-span-7">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center lg:gap-8">
        <div className="flex items-center gap-5 sm:contents">
          <svg viewBox="-60 -60 120 120" className="moon-art w-24 shrink-0 lg:w-32" role="img" aria-label={`${look.name}, ${Math.round(look.fraction * 100)}% verlicht`}>
            <MoonDisc look={look} r={56} dark="rgb(255 255 255 / 0.07)" />
            <g className="craters" fill="#8d9ab3" opacity="0.2" transform={`rotate(${look.rotation})`}>
              <circle cx="-16" cy="-20" r="15" /><circle cx="14" cy="-24" r="9" /><circle cx="20" cy="-4" r="10" />
              <circle cx="-28" cy="8" r="12" /><circle cx="-8" cy="26" r="8" /><circle cx="33" cy="-20" r="6" />
            </g>
          </svg>
          <div className="sm:hidden"><MoonTitle name={look.name} fraction={look.fraction} alt={pos.altitude} az={pos.azimuth} /></div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-4 hidden sm:block"><MoonTitle name={look.name} fraction={look.fraction} alt={pos.altitude} az={pos.azimuth} /></div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            {items.map(([k, v]) => (
              <div key={k}>
                <dt className="text-[14px] text-muted">{k}</dt>
                <dd className="whitespace-nowrap text-[17px] font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </Panel>
  )
}

const MoonTitle = ({ name, fraction, alt, az }: { name: string; fraction: number; alt: number; az: number }) => (
  <>
    <p className="stat flex items-center gap-2"><Moon size={18} className="shrink-0 text-moon" />{name}</p>
    <p className="mt-1 text-[14px] text-muted tabular-nums">
      {Math.round(fraction * 100)}% verlicht, {alt >= 0 ? `${degrees(alt)} hoog in het ${wind(az)}` : 'nu onder de horizon'}
    </p>
  </>
)
