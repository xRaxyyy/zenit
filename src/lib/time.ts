// Tijdzonehulp: alles in de app rekent met UTC-instants (ms) en toont ze in de zone van de gekozen plaats.

export const MIN = 60_000
export const HOUR = 60 * MIN
export const DAY = 24 * HOUR

const partFormatters = new Map<string, Intl.DateTimeFormat>()

function parts(t: number, tz: string) {
  let f = partFormatters.get(tz)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })
    partFormatters.set(tz, f)
  }
  const o: Record<string, number> = {}
  for (const p of f.formatToParts(t)) if (p.type !== 'literal') o[p.type] = Number(p.value)
  return o as { year: number; month: number; day: number; hour: number; minute: number; second: number }
}

/** Minuten ten oosten van UTC op instant t. */
export function offsetMinutes(t: number, tz: string): number {
  const p = parts(t, tz)
  const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
  return Math.round((wall - Math.floor(t / 1000) * 1000) / MIN)
}

/** Kalenderdag als 'JJJJ-MM-DD'. */
export type DayKey = string

const pad = (n: number) => String(n).padStart(2, '0')

export function dayKey(t: number, tz: string): DayKey {
  const p = parts(t, tz)
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`
}

export function shiftDay(key: DayKey, days: number): DayKey {
  return new Date(Date.parse(`${key}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10)
}

export const yearOf = (key: DayKey) => Number(key.slice(0, 4))

/** Zet lokale kloktijd om naar een instant. */
export function zoned(key: DayKey, msIntoDay: number, tz: string): number {
  const wall = Date.parse(`${key}T00:00:00Z`) + msIntoDay
  let t = wall - offsetMinutes(wall, tz) * MIN
  t = wall - offsetMinutes(t, tz) * MIN
  return t
}

export interface DayBounds {
  start: number
  end: number
}

/** Middernacht tot middernacht; 23 of 25 uur lang bij het verzetten van de klok. */
export function dayBounds(key: DayKey, tz: string): DayBounds {
  return { start: zoned(key, 0, tz), end: zoned(shiftDay(key, 1), 0, tz) }
}

/** Kloktijd in ms sinds lokale middernacht (0..24u), voor de jaargrafiek. */
export function wallMs(t: number, tz: string): number {
  const p = parts(t, tz)
  return p.hour * HOUR + p.minute * MIN + p.second * 1000
}

export const daysInYear = (y: number) => (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / DAY
