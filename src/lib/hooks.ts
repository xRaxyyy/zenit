import { useEffect, useLayoutEffect, useRef, useState } from 'react'

export function useNow(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    let id = 0
    const tick = () => {
      setNow(Date.now())
      id = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 5)
    }
    tick()
    // Achtergrondtabbladen lopen achter; direct bijwerken zodra de pagina weer zichtbaar is.
    const wake = () => !document.hidden && setNow(Date.now())
    document.addEventListener('visibilitychange', wake)
    return () => {
      clearTimeout(id)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [])
  return now
}

export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current!
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, size] as const
}

/** Laat een getal vloeiend naar zijn doel glijden, voor kleurovergangen bij sprongen in tijd of plaats. */
export function useGlide(target: number, still: boolean): number {
  const [value, setValue] = useState(target)
  const current = useRef(target)
  // Blijft staan als het doel verandert, zodat de kleur tijdens doorlopend slepen gewoon meeloopt.
  const last = useRef(0)
  useEffect(() => {
    let id = 0
    const step = (now: number) => {
      const diff = target - current.current
      const done = still || Math.abs(diff) < 0.02
      const dt = Math.min(50, Math.max(0, now - last.current))
      current.current = done ? target : current.current + diff * (1 - Math.exp(-dt / 70))
      last.current = now
      setValue(current.current)
      if (!done) id = requestAnimationFrame(step)
    }
    id = requestAnimationFrame(step)
    return () => cancelAnimationFrame(id)
  }, [target, still])
  return value
}
