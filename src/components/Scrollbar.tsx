import { useEffect, useRef, type PointerEvent, type RefObject } from 'react'

const MIN_THUMB = 36

/**
 * Eigen scrollbalk van divs. Het scrollen zelf blijft van de browser (wiel, toetsen, aanraken);
 * de balk volgt alleen en laat zich slepen. Zonder `target` hoort hij bij de pagina.
 */
export function Scrollbar({ target }: { target?: RefObject<HTMLElement | null> }) {
  const track = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLDivElement>(null)
  /** Afstand van de muis tot de bovenkant van de greep tijdens het slepen. */
  const grip = useRef<number | null>(null)
  const scroller = () => target?.current ?? document.documentElement

  useEffect(() => {
    const el = scroller()
    let frame = 0
    let idle = 0
    const draw = () => {
      frame = 0
      const [t, b] = [track.current, thumb.current]
      if (!t || !b) return
      const room = el.scrollHeight - el.clientHeight
      t.dataset.hidden = String(room <= 1)
      const h = t.clientHeight
      const size = Math.min(h, Math.max(MIN_THUMB, (el.clientHeight / el.scrollHeight) * h))
      b.style.height = `${size}px`
      b.style.transform = `translateY(${room > 0 ? (el.scrollTop / room) * (h - size) : 0}px)`
    }
    const queue = () => {
      frame ||= requestAnimationFrame(draw)
    }
    const onScroll = () => {
      queue()
      if (track.current) track.current.dataset.moving = 'true'
      clearTimeout(idle)
      idle = window.setTimeout(() => track.current && (track.current.dataset.moving = 'false'), 700)
    }
    const source: EventTarget = target ? el : window
    source.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', queue)
    const size = new ResizeObserver(queue)
    size.observe(target ? el : document.body)
    // Zoekresultaten veranderen de inhoud zonder dat de lijst zelf van maat verandert.
    const content = new MutationObserver(queue)
    if (target) content.observe(el, { childList: true })
    draw()
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(idle)
      source.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', queue)
      size.disconnect()
      content.disconnect()
    }
  }, [target])

  const scrollToPointer = (y: number) => {
    const el = scroller()
    const r = track.current!.getBoundingClientRect()
    const size = thumb.current!.offsetHeight
    const f = (y - r.top - grip.current!) / Math.max(1, r.height - size)
    el.scrollTo({ top: Math.min(1, Math.max(0, f)) * (el.scrollHeight - el.clientHeight), behavior: 'instant' })
  }
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    e.currentTarget.dataset.drag = 'true'
    const b = thumb.current!.getBoundingClientRect()
    const onThumb = e.clientY >= b.top && e.clientY <= b.bottom
    // Naast de greep geklikt: die springt met zijn midden naar de muis en is meteen te slepen.
    grip.current = onThumb ? e.clientY - b.top : b.height / 2
    if (!onThumb) scrollToPointer(e.clientY)
  }
  const up = (e: PointerEvent<HTMLDivElement>) => {
    grip.current = null
    e.currentTarget.dataset.drag = 'false'
  }

  return (
    <div
      ref={track}
      className={`scrollbar ${target ? 'scrollbar-list' : 'scrollbar-page'}`}
      data-testid={target ? 'scrollbar-list' : 'scrollbar-page'}
      aria-hidden
      onPointerDown={down}
      onPointerMove={(e) => grip.current != null && scrollToPointer(e.clientY)}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <div ref={thumb} className="scrollbar-thumb"><div /></div>
    </div>
  )
}
