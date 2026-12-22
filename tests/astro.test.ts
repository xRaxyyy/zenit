import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as SunCalc from 'suncalc'
import { CITIES, placeFromCoords, searchCities } from '../src/lib/cities.ts'
import {
  RISE_ALTITUDE, moonDay, moonLook, moonPhaseName, nextMoonPhase, nextSolstice, seasonInstant, seasons, sunDay, sunPosition, yearDays,
} from '../src/lib/astro.ts'
import { DAY, HOUR, MIN, dayBounds, zoned } from '../src/lib/time.ts'
import { clock, signedDelta, wind } from '../src/lib/format.ts'

const city = (n: string) => CITIES.find((c) => c.name === n)!
const ams = city('Amsterdam')
const near = (a: number, b: number, tol: number, msg?: string) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`)

test('zonnewendes en equinoxen 2026/2027 kloppen met gepubliceerde tijden', () => {
  const known: [number, number, string][] = [
    [2026, 0, '2026-03-20T14:46Z'], [2026, 1, '2026-06-21T08:24Z'], [2026, 2, '2026-09-23T00:05Z'],
    [2026, 3, '2026-12-21T20:50Z'], [2027, 1, '2027-06-21T14:11Z'],
  ]
  for (const [y, i, iso] of known) near(seasonInstant(y, i), Date.parse(iso), 2 * MIN, iso)
})

test('Meeus-zonnewende valt samen met de hoogste zonsdeclinatie volgens suncalc', () => {
  const at = seasonInstant(2026, 1)
  const dec = (t: number) => SunCalc.getPosition(new Date(t), 90, 0).altitude
  // De declinatie is symmetrisch rond de zonnewende.
  near(dec(at - 5 * DAY), dec(at + 5 * DAY), 0.01)
  assert.ok(dec(at) > dec(at - 5 * DAY) && dec(at) > dec(at + 5 * DAY))
})

test('Amsterdam: opkomst en ondergang rond de zonnewendes', () => {
  const s = sunDay('2026-06-21', ams)
  near(s.sunrise!, zoned('2026-06-21', 5 * HOUR + 18 * MIN, ams.tz), 2 * MIN)
  near(s.sunset!, zoned('2026-06-21', 22 * HOUR + 6 * MIN, ams.tz), 2 * MIN)
  const w = sunDay('2026-12-21', ams)
  near(w.sunrise!, zoned('2026-12-21', 8 * HOUR + 48 * MIN, ams.tz), 2 * MIN)
  near(w.sunset!, zoned('2026-12-21', 16 * HOUR + 29 * MIN, ams.tz), 2 * MIN)
})

test('drempel voor zonsopkomst past bij de tijden van suncalc', () => {
  const d = sunDay('2026-12-22', ams)
  near(sunPosition(d.sunrise!, ams).altitude, RISE_ALTITUDE, 0.1)
})

test('daglengte wordt na de winterzonnewende langer en verloopt glad', () => {
  const diff = sunDay('2026-12-22', ams).dayLength - sunDay('2026-12-21', ams).dayLength
  assert.ok(diff > 0 && diff < 20_000, String(diff))
  const y = yearDays(2026, ams)
  assert.equal(y.length, 365)
  for (let i = 1; i < y.length; i++) assert.ok(Math.abs(y[i].dayLength - y[i - 1].dayLength) < 5 * MIN)
  const longest = y.reduce((a, b) => (b.dayLength > a.dayLength ? b : a))
  assert.ok(['2026-06-20', '2026-06-21', '2026-06-22'].includes(longest.key), longest.key)
  assert.equal(yearDays(2028, ams).length, 366)
})

test('volgende zonnewende springt door naar juni 2027', () => {
  const s = nextSolstice(Date.parse('2026-12-22T09:00Z'), ams)
  assert.equal(s.id, 'zomer')
  assert.equal(s.key, '2027-06-21')
})

test('zomertijd: dagen van 23 en 25 uur', () => {
  const len = (k: string) => { const b = dayBounds(k, ams.tz); return (b.end - b.start) / HOUR }
  assert.deepEqual(['2026-03-29', '2026-10-25', '2026-12-22'].map(len), [23, 25, 24])
  assert.equal(clock(zoned('2026-03-29', 12 * HOUR, ams.tz), ams.tz), '12:00')
})

test('poolgebied en zuidelijk halfrond', () => {
  const t = city('Tromsø')
  assert.equal(sunDay('2026-12-22', t).polar, 'down')
  assert.equal(sunDay('2026-12-22', t).dayLength, 0)
  assert.equal(sunDay('2026-06-21', t).polar, 'up')
  const s = seasons(2026, city('Sydney'))
  assert.equal(s[1].id, 'winter')
  assert.ok(s[3].dayLength > s[1].dayLength)
})

test('elke plaats levert een compleet jaar zonder NaN, binnen de eigen kalenderdag', () => {
  for (const p of CITIES.slice(38)) {
    for (const d of yearDays(2026, p)) assert.ok(d.dayLength >= 0 && d.dayLength <= DAY, `${p.name} ${d.key}`)
    for (const k of ['2026-03-29', '2026-07-01', '2026-12-22']) {
      const s = sunDay(k, p)
      if (p.lat < 60) assert.ok(s.sunrise! >= s.bounds.start && s.sunset! < s.bounds.end, p.name)
      const m = moonDay(k, p)
      for (const x of [m.rise, m.set]) if (x != null) assert.ok(x >= s.bounds.start && x < s.bounds.end, p.name)
    }
  }
})

test('maan: fasenamen, volgende volle maan en kanteling', () => {
  assert.equal(moonPhaseName(0.99), 'Nieuwe maan')
  assert.equal(moonPhaseName(0.46), 'Wassende maan')
  assert.equal(moonPhaseName(0.5), 'Volle maan')
  // Volle maan van 24 december 2026, 01:28 UTC.
  near(nextMoonPhase(Date.parse('2026-12-22T09:00Z'), 0.5), Date.parse('2026-12-24T01:28Z'), 15 * MIN)
  // Eerste kwartier hoog in het zuiden: rechterkant (westen) verlicht, dus nauwelijks gedraaid.
  const fq = nextMoonPhase(Date.parse('2026-12-10T00:00Z'), 0.25)
  let best = fq
  for (let t = fq - DAY / 2; t < fq + DAY / 2; t += 10 * MIN)
    if (SunCalc.getMoonPosition(new Date(t), ams.lat, ams.lng).altitude > SunCalc.getMoonPosition(new Date(best), ams.lat, ams.lng).altitude) best = t
  const r = ((moonLook(best, ams).rotation % 360) + 540) % 360 - 180
  assert.ok(Math.abs(r) < 35, String(r))
})

test('opmaak en zoeken', () => {
  assert.equal(signedDelta(134_000), '+2m 14s')
  assert.equal(signedDelta(-68_000), '-1m 08s')
  assert.equal(wind(359), 'noorden')
  assert.equal(wind(225), 'zuidwesten')
  assert.equal(searchCities('tromso')[0].name, 'Tromsø')
  assert.equal(placeFromCoords(52.51, 6.1, ams.tz).name, 'Zwolle')
})
