import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { animate, useReducedMotion } from 'framer-motion'
import { TopBar } from './components/Hud'
import { LocationPicker } from './components/LocationPicker'
import { Scrubber } from './components/Scrubber'
import { Scrollbar } from './components/Scrollbar'
import { SkyStage } from './components/SkyStage'
import { Today } from './components/Today'
import { Year } from './components/Year'
import { RISE_ALTITUDE, moonDay, nextSunEvent, skyPhase, sunDay, sunPosition, yearDays, type Place } from './lib/astro'
import { CITIES, placeFromCoords } from './lib/cities'
import { clockSeconds, degrees, longDate, spoken, wind } from './lib/format'
import { useGlide, useNow } from './lib/hooks'
import { skyPalette } from './lib/sky'
import { MIN, dayBounds, dayKey, shiftDay, wallMs, yearOf, zoned, type DayKey } from './lib/time'

const STORE = 'zenit.plaats'

function savedPlace(): Place | null {
  try {
    const p = JSON.parse(localStorage.getItem(STORE) ?? 'null')
    if (typeof p?.name !== 'string' || !Number.isFinite(p.lat) || !Number.isFinite(p.lng)) return null
    new Intl.DateTimeFormat('nl', { timeZone: p.tz })
    // Een plaatsnaam die niet meer in de lijst staat, wordt de dichtstbijzijnde die er wel in staat.
    const known = p.name === 'Mijn locatie' || CITIES.some((c) => c.name === p.name)
    return known ? p : placeFromCoords(p.lat, p.lng, p.tz)
  } catch {
    return null
  }
}
function savePlace(p: Place) {
  try {
    localStorage.setItem(STORE, JSON.stringify(p))
  } catch {
    // Privémodus: dan onthouden we de plaats gewoon niet.
  }
}

const capital = (s: string) => s[0].toUpperCase() + s.slice(1)

export default function App() {
  const still = useReducedMotion() ?? false
  const now = useNow()
  const [saved] = useState(savedPlace)
  const [place, setPlace] = useState<Place>(saved ?? CITIES[0])
  const [status, setStatus] = useState<string | null>(null)
  const [locating, setLocating] = useState(false)
  /** null = live meelopen; anders het gekozen moment. */
  const [pinned, setPinned] = useState<number | null>(null)
  const t = pinned ?? now
  const tween = useRef<{ stop: () => void } | null>(null)
  const latest = useRef({ t, place, pinned })
  latest.current = { t, place, pinned }

  const key = dayKey(t, place.tz)
  const todayKey = dayKey(now, place.tz)
  const sun = useMemo(() => sunDay(key, place), [key, place])
  const moon = useMemo(() => moonDay(key, place), [key, place])
  const viewYear = yearOf(key)
  const [chartYear, setChartYear] = useState(viewYear)
  useEffect(() => setChartYear(viewYear), [viewYear])
  const viewDays = useMemo(() => yearDays(viewYear, place), [viewYear, place])
  const chartDays = useMemo(() => (chartYear === viewYear ? viewDays : yearDays(chartYear, place)), [chartYear, viewYear, viewDays, place])

  /* ---------- Tijd ---------- */
  const scrub = useCallback((x: number) => {
    tween.current?.stop()
    setPinned(x)
  }, [])

  const glideTo = useCallback((target: number, live = false) => {
    tween.current?.stop()
    const from = latest.current.t
    const sameDay = dayKey(from, latest.current.place.tz) === dayKey(target, latest.current.place.tz)
    if (still || !sameDay) return setPinned(live ? null : target)
    tween.current = animate(from, target, {
      duration: 1.1,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: setPinned,
      onComplete: () => setPinned(live ? null : target),
    })
  }, [still])

  const toSky = () => window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' })
  const showDay = (k: DayKey) => {
    scrub(sunDay(k, place).noon)
    toSky()
  }
  const stepDay = (delta: number) => {
    const k = shiftDay(key, delta)
    const b = dayBounds(k, place.tz)
    scrub(Math.min(zoned(k, wallMs(t, place.tz), place.tz), b.end - MIN))
  }

  /* ---------- Plaats ---------- */
  const choose = useCallback((p: Place, message: string | null = null) => {
    tween.current?.stop()
    const { pinned: at, place: old } = latest.current
    // Een gekozen moment blijft dezelfde datum en kloktijd, nu in de nieuwe tijdzone.
    if (at != null) setPinned(zoned(dayKey(at, old.tz), wallMs(at, old.tz), p.tz))
    setPlace(p)
    setStatus(message)
    savePlace(p)
  }, [])

  const locate = useCallback(() => {
    const fallback = () => {
      setLocating(false)
      setStatus(`Locatie niet beschikbaar, ${latest.current.place.name} wordt getoond`)
    }
    if (!('geolocation' in navigator)) return fallback()
    setLocating(true)
    const started = latest.current.place
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false)
        // Intussen zelf een stad gekozen? Dan wint die keuze.
        if (latest.current.place !== started) return
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
        choose(placeFromCoords(coords.latitude, coords.longitude, tz))
      },
      () => latest.current.place === started ? fallback() : setLocating(false),
      { timeout: 10_000, maximumAge: 600_000 },
    )
  }, [choose])

  const asked = useRef(false)
  useEffect(() => {
    if (saved || asked.current) return
    asked.current = true
    locate()
  }, [saved, locate])

  /* ---------- Kleur ---------- */
  const pos = sunPosition(t, place)
  const tint = useGlide(pos.altitude, still)
  const ground = skyPalette(tint).ground
  useLayoutEffect(() => {
    document.documentElement.style.setProperty('--ground', ground)
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', skyPalette(tint).zenith)
  }, [ground, tint])

  const event = useMemo(() => nextSunEvent(t, place), [Math.floor(t / MIN), place])
  const up = pos.altitude >= RISE_ALTITUDE

  return (
    <>
      <Scrollbar />
      <TopBar time={clockSeconds(t, place.tz)} altitude={degrees(pos.altitude)} live={pinned == null} onNow={() => glideTo(Date.now(), true)} />
      <main>
        <h1 className="sr-only">Stand van zon en maan boven {place.name}</h1>
        <SkyStage t={t} tint={tint} place={place} sun={sun} onScrub={scrub}>
          <header className="wrap pointer-events-none relative flex items-start justify-between gap-4 pt-5 sm:pt-7">
            <div className="max-w-[23rem] pt-14 sm:pt-0">
              <p className="clock" data-testid="clock">{clockSeconds(t, place.tz)}</p>
              <p className="mt-2 text-[16px] font-semibold">{capital(longDate(key))}</p>
              <p className="mt-1.5 text-[15px] leading-snug text-ink/90" data-testid="phase">
                {capital(skyPhase(pos.altitude))}. De zon staat {degrees(Math.abs(pos.altitude))} {up ? 'boven' : 'onder'} de horizon in het {wind(pos.azimuth)}
                {event ? `; zons${event.kind} over ${spoken(event.at - t)}.` : '.'}
              </p>
            </div>
            <div className="pointer-events-auto absolute right-4 top-4 z-20 flex flex-col items-end sm:right-8 sm:top-7">
              <LocationPicker place={place} status={status} locating={locating} onPick={(p) => choose(p)} onLocate={locate} />
            </div>
          </header>
        </SkyStage>
        <Scrubber t={t} now={now} live={pinned == null} sun={sun} place={place} onScrub={scrub} onDay={stepDay} onNow={() => glideTo(Date.now(), true)} />
        <Today
          t={t} isToday={key === todayKey} place={place} sun={sun} moon={moon} year={viewDays}
          onJump={(x) => {
            glideTo(x)
            toSky()
          }}
        />
        <Year now={now} place={place} year={chartYear} days={chartDays} viewKey={key} todayKey={todayKey} onYear={setChartYear} onDay={showDay} />
      </main>
      <footer className="wrap border-t border-line pb-10 pt-6 text-[13px] leading-relaxed text-muted">
        <p className="max-w-2xl">
          Alles wordt in je browser berekend; je locatie verlaat dit apparaat niet. Tijden gelden voor {place.name} in de lokale
          tijdzone en een vrije horizon. Zon en maan zijn groter getekend dan in het echt. De heldere sterren staan op hun werkelijke
          plek, de zwakke zijn sfeer.
        </p>
      </footer>
    </>
  )
}
