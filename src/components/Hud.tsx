import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { AnimatePresence, motion, useInView, useMotionValueEvent, useReducedMotion, useScroll, useSpring } from 'framer-motion'
import { RotateCcw } from 'lucide-react'

const EASE = [0.16, 1, 0.3, 1] as const

/** Paneel dat bij het scrollen binnenkomt, meekantelt met de muis en zijn hoekhaken uitklapt bij hover. */
export function Panel({ title, className = '', inner = '', order = 0, children }: {
  title: string
  className?: string
  inner?: string
  order?: number
  children: ReactNode
}) {
  const still = useReducedMotion()
  const move = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return
    const el = e.currentTarget
    const r = el.getBoundingClientRect()
    const [x, y] = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]
    el.style.setProperty('--mx', `${x * 100}%`)
    el.style.setProperty('--my', `${y * 100}%`)
    if (still) return
    el.style.setProperty('--ry', `${(x - 0.5) * 5}deg`)
    el.style.setProperty('--rx', `${(0.5 - y) * 5}deg`)
  }
  const leave = (e: PointerEvent<HTMLElement>) => {
    e.currentTarget.style.setProperty('--rx', '0deg')
    e.currentTarget.style.setProperty('--ry', '0deg')
  }
  return (
    <motion.div
      className={`panel-wrap ${className}`}
      initial={still ? false : { opacity: 0, y: 70, rotateX: -14 }}
      whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.9, ease: EASE, delay: order * 0.09 }}
    >
      <section className={`card ${inner}`} aria-label={title} onPointerMove={move} onPointerLeave={leave}>
        <i className="corner" /><i className="corner" /><i className="corner" /><i className="corner" />
        <h3 className="card-title">{title}</h3>
        {children}
      </section>
    </motion.div>
  )
}

/** Kop die tijdens het scrollen van smal naar breed uitvouwt (de breedte-as van het variabele lettertype). */
export function ScrollHeading({ id, children }: { id: string; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null)
  const still = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'start 0.55'] })
  const open = useSpring(scrollYProgress, { stiffness: 160, damping: 28 })
  return (
    <motion.h2 id={id} ref={ref} className="h2" style={{ '--open': still ? 1 : open } as never}>
      {children}
    </motion.h2>
  )
}

/** Cijfers lopen kort door elkaar en vallen van links naar rechts op hun plek. */
export function Decode({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const still = useReducedMotion()
  const seen = useInView(ref, { once: true })
  const [shown, setShown] = useState(text)
  useEffect(() => {
    if (still || !seen) return setShown(text)
    const begin = performance.now()
    let id = 0
    const step = (now: number) => {
      const fixed = ((now - begin) / 650) * text.length
      setShown([...text].map((c, i) => (i >= fixed && /\d/.test(c) ? String(Math.floor(Math.random() * 10)) : c)).join(''))
      if (fixed < text.length) id = requestAnimationFrame(step)
    }
    id = requestAnimationFrame(step)
    return () => cancelAnimationFrame(id)
  }, [text, seen, still])
  return <span ref={ref}><span aria-hidden>{shown}</span><span className="sr-only">{text}</span></span>
}

const LINKS = [['hemel', 'Hemel'], ['dag', 'Dag'], ['jaar', 'Jaar']] as const

/** Vaste balk zodra de grote klok uit beeld is: tijd, zonshoogte, navigatie en leesvoortgang. */
export function TopBar({ time, altitude, live, onNow }: { time: string; altitude: string; live: boolean; onNow: () => void }) {
  const still = useReducedMotion()
  const { scrollY, scrollYProgress } = useScroll()
  const progress = useSpring(scrollYProgress, { stiffness: 200, damping: 40 })
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState<string>('hemel')
  useMotionValueEvent(scrollY, 'change', (y) => {
    setOpen(y > 260)
    const line = window.innerHeight * 0.45
    let current = 'hemel'
    for (const [id] of LINKS) if ((document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < line) current = id
    setActive(current)
  })
  const go = (id: string) => {
    const behavior = still ? 'auto' : 'smooth'
    if (id === 'hemel') window.scrollTo({ top: 0, behavior })
    else document.getElementById(id)?.scrollIntoView({ behavior, block: 'start' })
  }
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="topbar"
          data-testid="topbar"
          initial={still ? { opacity: 0 } : { y: '-100%' }}
          animate={still ? { opacity: 1 } : { y: 0 }}
          exit={still ? { opacity: 0 } : { y: '-100%' }}
          transition={{ duration: 0.45, ease: EASE }}
        >
          <div className="wrap flex h-14 items-center gap-4 sm:gap-6">
            <span className="text-[19px] font-semibold tabular-nums">{time}</span>
            <span className="hidden text-[14px] text-muted tabular-nums md:inline">zon {altitude}</span>
            {!live && (
              <button className="icon-btn text-sun" onClick={onNow} aria-label="Terug naar de huidige tijd"><RotateCcw size={17} /></button>
            )}
            <nav className="ml-auto flex" aria-label="Onderdelen">
              {LINKS.map(([id, label]) => (
                <button key={id} className="nav-btn" aria-current={active === id} onClick={() => go(id)}>
                  {label}
                  {active === id && <motion.i layoutId="nav" className="nav-mark" transition={{ duration: 0.35, ease: EASE }} />}
                </button>
              ))}
            </nav>
          </div>
          <motion.i className="progress" style={{ scaleX: progress }} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

