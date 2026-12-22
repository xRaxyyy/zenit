import { test } from 'node:test'
import assert from 'node:assert/strict'
import { skyPalette } from '../src/lib/sky.ts'

const nums = (s: string) => s.match(/\d+/g)!.map(Number)
const lum = (c: number[]) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a: number[], b: number[]) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
const mix = (a: number[], b: number[], f: number) => a.map((v, i) => v + (b[i] - v) * f)

test('tekst blijft leesbaar bij elke zonshoogte', () => {
  const ink = [241, 244, 250]
  const muted = [183, 195, 214]
  for (let alt = -30; alt <= 90; alt += 0.5) {
    const p = skyPalette(alt)
    const panelHover = mix(nums(p.ground), [255, 255, 255], 0.09)
    assert.ok(ratio(muted, panelHover) >= 4.5, `gedempt op paneel bij ${alt}: ${ratio(muted, panelHover)}`)
    // Onder de muis komt er licht bij (--lit); de gedempte tekst wordt daar zelf ook lichter.
    const lit = mix(panelHover, [255, 255, 255], 0.08)
    assert.ok(ratio([219, 227, 239], lit) >= 4.5, `gedempt onder muislicht bij ${alt}: ${ratio([219, 227, 239], lit)}`)
    // De statusregel eindigt op ongeveer 30% van de luchthoogte, dus halverwege zenit en midden.
    const sky = mix(nums(p.zenith), nums(p.mid), 0.5)
    assert.ok(ratio(mix(sky, ink, 0.9), sky) >= 4.5, `status op lucht bij ${alt}: ${ratio(mix(sky, ink, 0.9), sky)}`)
  }
})
