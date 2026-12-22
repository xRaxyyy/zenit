import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronDown, LocateFixed, MapPin, Search } from 'lucide-react'
import type { Place } from '../lib/astro'
import { searchCities } from '../lib/cities'
import { Scrollbar } from './Scrollbar'

interface Props {
  place: Place
  status: string | null
  locating: boolean
  onPick: (p: Place) => void
  onLocate: () => void
}

export function LocationPicker({ place, status, locating, onPick, onLocate }: Props) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const id = useId()
  const results = searchCities(query)

  useEffect(() => {
    if (!open) return
    const away = (e: Event) => !root.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  useEffect(() => {
    list.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const close = () => {
    setOpen(false)
    trigger.current?.focus()
  }
  const pick = (p: Place) => {
    onPick(p)
    close()
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close()
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const d = e.key === 'ArrowDown' ? 1 : -1
      setActive((a) => Math.min(results.length - 1, Math.max(0, a + d)))
    } else if (e.key === 'Enter' && results[active]) pick(results[active])
  }

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        className="btn-place"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => {
          setQuery('')
          setActive(0)
          setOpen((o) => !o)
        }}
      >
        <MapPin size={16} />
        <span className="max-w-[44vw] truncate">{place.name}</span>
        <ChevronDown size={15} className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      <p role="status" className="mt-1.5 max-w-60 text-right text-[12.5px] leading-snug text-ink/85 sm:max-w-none">{status}</p>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Plaats kiezen"
            className="popover"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            onKeyDown={onKey}
          >
            <label className="flex items-center gap-2.5 border-b border-line px-4">
              <Search size={16} className="shrink-0 text-muted" />
              <input
                autoFocus
                className="h-12 w-full bg-transparent text-[16px] outline-none placeholder:text-muted"
                placeholder="Zoek een plaats of land"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setActive(0)
                }}
                role="combobox"
                aria-expanded
                aria-controls={`${id}-list`}
                aria-activedescendant={results.length ? `${id}-${active}` : undefined}
              />
            </label>
            <button className="option w-full border-b border-line" onClick={() => { onLocate(); close() }} disabled={locating}>
              <LocateFixed size={16} className="text-sun" />
              <span>{locating ? 'Locatie bepalen…' : 'Gebruik mijn locatie'}</span>
            </button>
            <div className="relative">
            <ul ref={list} id={`${id}-list`} role="listbox" aria-label="Plaatsen" className="no-native-bar max-h-72 overflow-y-auto overscroll-contain py-1">
              {results.map((p, i) => (
                <li
                  key={p.name}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={p.name === place.name}
                  className="option"
                  data-active={i === active}
                  onPointerMove={() => setActive(i)}
                  onClick={() => pick(p)}
                >
                  <span>{p.name}</span>
                  <span className="ml-auto truncate text-[13px] text-muted">{p.region}</span>
                  {p.name === place.name && <Check size={15} className="shrink-0 text-sun" />}
                </li>
              ))}
            </ul>
            <Scrollbar target={list} />
            </div>
            {!results.length && <p className="px-4 pb-5 pt-2 text-[14px] text-muted">Geen plaats gevonden. Kies een grotere stad in de buurt.</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
