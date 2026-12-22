import type { MoonLook } from '../lib/astro'

/** Maanschijf met de juiste verlichting en kanteling zoals de waarnemer hem ziet. */
export function MoonDisc({ look, r, dark = 'rgb(255 255 255 / 0.1)' }: { look: MoonLook; r: number; dark?: string }) {
  const rx = Math.abs(1 - 2 * look.fraction) * r
  const lit = `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${rx} ${r} 0 0 ${look.fraction > 0.5 ? 1 : 0} 0 ${-r}Z`
  return (
    <g transform={`rotate(${look.rotation})`}>
      <circle r={r} fill={dark} />
      <path d={lit} fill="var(--color-moon)" />
    </g>
  )
}
