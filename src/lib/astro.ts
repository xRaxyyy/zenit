import * as SunCalc from 'suncalc'
import {
  DAY, HOUR, MIN, dayBounds, dayKey, daysInYear, offsetMinutes, shiftDay, wallMs, zoned, type DayBounds, type DayKey,
} from './time.ts'

export interface Place {
  name: string
  region: string
  lat: number
  lng: number
  tz: string
}

const ms = (d: Date | null | undefined) => (d ? d.getTime() : null)

export interface SunDay {
  key: DayKey
  bounds: DayBounds
  sunrise: number | null
  sunset: number | null
  noon: number
  goldenMorning: [number, number] | null
  goldenEvening: [number, number] | null
  civilDawn: number | null
  civilDusk: number | null
  /** 'up' = middernachtzon, 'down' = poolnacht. */
  polar: 'up' | 'down' | null
  dayLength: number
}

export function sunDay(key: DayKey, p: Place): SunDay {
  const bounds = dayBounds(key, p.tz)
  const midday = zoned(key, 12 * HOUR, p.tz)
  const t = SunCalc.getTimes(new Date(midday), p.lat, p.lng, 0, offsetMinutes(midday, p.tz))
  const sunrise = ms(t.sunrise)
  const sunset = ms(t.sunset)
  const polar = t.alwaysUp ? 'up' : t.alwaysDown ? 'down' : null

  let dayLength: number
  if (polar) dayLength = polar === 'up' ? DAY : 0
  else if (sunrise != null && sunset != null) dayLength = sunset >= sunrise ? sunset - sunrise : DAY - (sunrise - sunset)
  else if (sunrise != null) dayLength = bounds.end - sunrise
  else if (sunset != null) dayLength = sunset - bounds.start
  else dayLength = 0

  // Komt de zon wel op maar nooit boven 6°, dan is de hele dag gouden uur.
  const noon = t.solarNoon.getTime()
  const goldenEnd = ms(t.goldenHourEnd)
  const goldenStart = ms(t.goldenHour)
  return {
    key,
    bounds,
    sunrise,
    sunset,
    noon,
    goldenMorning: sunrise != null ? [sunrise, goldenEnd ?? noon] : null,
    goldenEvening: sunset != null ? [goldenStart ?? noon, sunset] : null,
    civilDawn: ms(t.dawn),
    civilDusk: ms(t.dusk),
    polar,
    dayLength,
  }
}

export interface MoonDay {
  rise: number | null
  set: number | null
  always: 'up' | 'down' | null
}

export function moonDay(key: DayKey, p: Place): MoonDay {
  const { start, end } = dayBounds(key, p.tz)
  const mid = new Date((start + end) / 2)
  // Op de dag van het verzetten van de klok dekt één vaste offset niet de hele dag; dan beide proberen.
  const offsets = new Set([offsetMinutes(start, p.tz), offsetMinutes(end - 1, p.tz)])
  let rise: number | null = null
  let set: number | null = null
  let always: MoonDay['always'] = null
  for (const o of offsets) {
    const t = SunCalc.getMoonTimes(mid, p.lat, p.lng, o)
    const r = ms(t.rise)
    const s = ms(t.set)
    if (rise == null && r != null && r >= start && r < end) rise = r
    if (set == null && s != null && s >= start && s < end) set = s
    if (t.alwaysUp) always = 'up'
    if (t.alwaysDown) always = 'down'
  }
  return { rise, set, always: rise == null && set == null ? always : null }
}

export const sunPosition = (t: number, p: Place) => SunCalc.getPosition(new Date(t), p.lat, p.lng)
export const moonPosition = (t: number, p: Place) => SunCalc.getMoonPosition(new Date(t), p.lat, p.lng)

export interface MoonLook {
  fraction: number
  phase: number
  name: string
  /** Draaiing (graden, met de klok mee) voor een schijf waarvan de verlichte kant naar rechts wijst. */
  rotation: number
}

export function moonPhaseName(phase: number): string {
  // Hoofdfasen gelden rond het exacte moment (ongeveer een etmaal), niet als een achtste van de cyclus.
  const near = (x: number) => Math.abs(((phase - x + 1.5) % 1) - 0.5) < 0.017
  if (near(0)) return 'Nieuwe maan'
  if (near(0.25)) return 'Eerste kwartier'
  if (near(0.5)) return 'Volle maan'
  if (near(0.75)) return 'Laatste kwartier'
  if (phase < 0.25) return 'Wassende maansikkel'
  if (phase < 0.5) return 'Wassende maan'
  if (phase < 0.75) return 'Afnemende maan'
  return 'Afnemende maansikkel'
}

export function moonLook(t: number, p: Place): MoonLook {
  const i = SunCalc.getMoonIllumination(new Date(t))
  const { parallacticAngle } = moonPosition(t, p)
  return {
    fraction: i.fraction,
    phase: i.phase,
    name: moonPhaseName(i.phase),
    rotation: -(i.angle - parallacticAngle) - 90,
  }
}

/** Eerstvolgende moment na t waarop de maan de gevraagde fase (0 = nieuw, 0.5 = vol) bereikt. */
export function nextMoonPhase(t: number, target: number): number {
  const ahead = (x: number) => (((SunCalc.getMoonIllumination(new Date(x)).phase - target) % 1) + 1) % 1
  let lo = t
  while (ahead(lo + 6 * HOUR) >= ahead(lo)) lo += 6 * HOUR
  let hi = lo + 6 * HOUR
  while (hi - lo > MIN) {
    const m = (lo + hi) / 2
    if (ahead(m) > 0.5) lo = m
    else hi = m
  }
  return hi
}

export type SkyPhase = 'nacht' | 'astronomische schemering' | 'nautische schemering' | 'burgerlijke schemering' | 'gouden uur' | 'dag'

/** suncalc geeft de schijnbare hoogte; de bovenrand raakt de horizon als het middelpunt hier staat. */
export const RISE_ALTITUDE = -0.27

export function skyPhase(altitude: number): SkyPhase {
  if (altitude >= 6) return 'dag'
  if (altitude >= RISE_ALTITUDE) return 'gouden uur'
  if (altitude >= -6) return 'burgerlijke schemering'
  if (altitude >= -12) return 'nautische schemering'
  if (altitude >= -18) return 'astronomische schemering'
  return 'nacht'
}

export function nextSunEvent(t: number, p: Place): { kind: 'opkomst' | 'ondergang'; at: number } | null {
  let key = dayKey(t, p.tz)
  for (let i = 0; i < 3; i++, key = shiftDay(key, 1)) {
    const d = sunDay(key, p)
    const next = [
      { kind: 'opkomst' as const, at: d.sunrise },
      { kind: 'ondergang' as const, at: d.sunset },
    ]
      .filter((e): e is { kind: 'opkomst' | 'ondergang'; at: number } => e.at != null && e.at > t)
      .sort((a, b) => a.at - b.at)[0]
    if (next) return next
  }
  return null
}

/* ---------- Zonnewendes en equinoxen (Meeus, Astronomical Algorithms, hoofdstuk 27) ---------- */

const JDE0 = [
  [2451623.80984, 365242.37404, 0.05169, -0.00411, -0.00057],
  [2451716.56767, 365241.62603, 0.00325, 0.00888, -0.0003],
  [2451810.21715, 365242.01767, -0.11575, 0.00337, 0.00078],
  [2451900.05952, 365242.74049, -0.06223, -0.00823, 0.00032],
]
const TERMS = [
  [485, 324.96, 1934.136], [203, 337.23, 32964.467], [199, 342.08, 20.186], [182, 27.85, 445267.112],
  [156, 73.14, 45036.886], [136, 171.52, 22518.443], [77, 222.54, 65928.934], [74, 296.72, 3034.906],
  [70, 243.58, 9037.513], [58, 119.81, 33718.147], [52, 297.17, 150.678], [50, 21.02, 2281.226],
  [45, 247.54, 29929.562], [44, 325.15, 31555.956], [29, 60.93, 4443.417], [18, 155.12, 67555.328],
  [17, 288.79, 4562.452], [16, 198.04, 62894.029], [14, 199.76, 31436.921], [12, 95.39, 14577.848],
  [12, 287.11, 31931.756], [12, 320.81, 34777.259], [9, 227.73, 1222.114], [8, 15.45, 16859.074],
]
const cosd = (d: number) => Math.cos((d * Math.PI) / 180)

/** index: 0 maart-equinox, 1 juni-zonnewende, 2 september-equinox, 3 december-zonnewende. */
export function seasonInstant(year: number, index: number): number {
  const y = (year - 2000) / 1000
  const jde0 = JDE0[index].reduce((sum, c, i) => sum + c * y ** i, 0)
  const T = (jde0 - 2451545) / 36525
  const w = 35999.373 * T - 2.47
  const dl = 1 + 0.0334 * cosd(w) + 0.0007 * cosd(2 * w)
  const s = TERMS.reduce((sum, [a, b, c]) => sum + a * cosd(b + c * T), 0)
  const deltaT = 69_200 // TT − UTC, nauwkeurig genoeg voor deze eeuw
  return (jde0 + (0.00001 * s) / dl - 2440587.5) * DAY - deltaT
}

export interface Season {
  id: 'lente' | 'zomer' | 'herfst' | 'winter'
  title: string
  note: string
  at: number
  key: DayKey
  dayLength: number
}

const NORTH: Season['id'][] = ['lente', 'zomer', 'herfst', 'winter']
const SOUTH: Season['id'][] = ['herfst', 'winter', 'lente', 'zomer']
const TITLES: Record<Season['id'], [string, string]> = {
  lente: ['Lente-equinox', 'Dag en nacht vrijwel even lang'],
  zomer: ['Zomerzonnewende', 'Langste dag'],
  herfst: ['Herfst-equinox', 'Dag en nacht vrijwel even lang'],
  winter: ['Winterzonnewende', 'Kortste dag'],
}

export function seasons(year: number, p: Place): Season[] {
  return (p.lat >= 0 ? NORTH : SOUTH).map((id, i) => {
    const at = seasonInstant(year, i)
    const key = dayKey(at, p.tz)
    return { id, title: TITLES[id][0], note: TITLES[id][1], at, key, dayLength: sunDay(key, p).dayLength }
  })
}

export function nextSolstice(t: number, p: Place): Season {
  const y = Number(dayKey(t, p.tz).slice(0, 4))
  return [...seasons(y, p), ...seasons(y + 1, p)].find((s) => s.at > t && (s.id === 'zomer' || s.id === 'winter'))!
}

export interface YearDay {
  key: DayKey
  /** Kloktijden in ms sinds middernacht; null bij pooldag of poolnacht. */
  rise: number | null
  set: number | null
  dawn: number | null
  dusk: number | null
  polar: SunDay['polar']
  dayLength: number
}

export function yearDays(year: number, p: Place): YearDay[] {
  const first = `${year}-01-01`
  const wall = (t: number | null) => (t == null ? null : wallMs(t, p.tz))
  return Array.from({ length: daysInYear(year) }, (_, i) => {
    const d = sunDay(shiftDay(first, i), p)
    return {
      key: d.key,
      rise: wall(d.sunrise),
      set: wall(d.sunset),
      dawn: wall(d.civilDawn),
      dusk: wall(d.civilDusk),
      polar: d.polar,
      dayLength: d.dayLength,
    }
  })
}
