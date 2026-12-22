import { DAY, HOUR, MIN, type DayKey } from './time.ts'

const cache = new Map<string, Intl.DateTimeFormat>()
function fmt(tz: string, name: string, opts: Intl.DateTimeFormatOptions) {
  const k = `${tz}|${name}`
  let f = cache.get(k)
  if (!f) cache.set(k, (f = new Intl.DateTimeFormat('nl-NL', { timeZone: tz, ...opts })))
  return f
}

export const clock = (t: number | null | undefined, tz: string) =>
  t == null ? '–' : fmt(tz, 'hm', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(t)

export const clockSeconds = (t: number, tz: string) =>
  fmt(tz, 'hms', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(t)

const keyMs = (k: DayKey) => Date.parse(`${k}T12:00:00Z`)

export const longDate = (k: DayKey) =>
  fmt('UTC', 'long', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(keyMs(k))
export const mediumDate = (k: DayKey) =>
  fmt('UTC', 'medium', { weekday: 'short', day: 'numeric', month: 'long' }).format(keyMs(k))
export const dayMonth = (k: DayKey) => fmt('UTC', 'dm', { day: 'numeric', month: 'long' }).format(keyMs(k))

export function duration(ms: number): string {
  const m = Math.round(ms / MIN)
  return `${Math.floor(m / 60)}u ${String(m % 60).padStart(2, '0')}m`
}

/** '+2m 14s', '-1m 08s', '±0s'. */
export function signedDelta(ms: number): string {
  const s = Math.round(Math.abs(ms) / 1000)
  if (s === 0) return '±0s'
  const sign = ms > 0 ? '+' : '-'
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  if (h) return `${sign}${h}u ${String(m).padStart(2, '0')}m ${sec}s`
  return m ? `${sign}${m}m ${sec}s` : `${sign}${s}s`
}

/** 'nog 2 uur en 14 minuten' zonder het woord 'nog'. */
export function spoken(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / MIN))
  const h = Math.floor(total / 60)
  const m = total % 60
  const min = `${m} ${m === 1 ? 'minuut' : 'minuten'}`
  if (!h) return min
  return m ? `${h} uur en ${min}` : `${h} uur`
}

export function countdown(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const p = (n: number) => String(n).padStart(2, '0')
  return {
    days: Math.floor(s / (DAY / 1000)),
    clock: `${p(Math.floor((s % 86400) / (HOUR / 1000)))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`,
  }
}

const dec = new Intl.NumberFormat('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
export const degrees = (n: number) => `${dec.format(Math.abs(n) < 0.05 ? 0 : n).replace('-', '\u2212')}°`

const WINDS = [
  'noord', 'noordnoordoost', 'noordoost', 'oostnoordoost', 'oost', 'oostzuidoost', 'zuidoost', 'zuidzuidoost',
  'zuid', 'zuidzuidwest', 'zuidwest', 'westzuidwest', 'west', 'westnoordwest', 'noordwest', 'noordnoordwest',
]
const WINDS_SHORT = ['N', 'NNO', 'NO', 'ONO', 'O', 'OZO', 'ZO', 'ZZO', 'Z', 'ZZW', 'ZW', 'WZW', 'W', 'WNW', 'NW', 'NNW']
const windIndex = (az: number) => Math.round((((az % 360) + 360) % 360) / 22.5) % 16
/** Zelfstandig gebruikt: 'in het zuidwesten'. */
export const wind = (az: number) => `${WINDS[windIndex(az)]}en`
export const windShort = (az: number) => WINDS_SHORT[windIndex(az)]
