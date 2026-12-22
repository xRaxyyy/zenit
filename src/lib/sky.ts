type RGB = [number, number, number]
const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB

// Kleur van de lucht en de grond per zonshoogte. De top blijft altijd diep genoeg voor lichte tekst.
const KEYS: [number, string, string, string, string][] = [
  // hoogte  zenit      midden     horizon    grond
  [-18, '#04060e', '#080d1c', '#101a33', '#080b14'],
  [-12, '#070c1d', '#0f1a38', '#223259', '#0a0f1c'],
  [-6, '#0f1e47', '#2a3768', '#6f5c84', '#0e1628'],
  [-2, '#1a3064', '#4a4d80', '#cf7f6b', '#121d30'],
  [1, '#234275', '#6a6590', '#f0a263', '#152538'],
  [5, '#255196', '#4c72a3', '#f2c78c', '#163042'],
  [12, '#1e579b', '#3f7bb3', '#c3d8df', '#16394c'],
  [30, '#1b569c', '#397bba', '#a5cee8', '#173f54'],
  [90, '#164f95', '#3479bd', '#98c8e8', '#18435a'],
]

export interface Palette {
  zenith: string
  mid: string
  horizon: string
  ground: string
}

export function skyPalette(alt: number): Palette {
  const a = Math.min(90, Math.max(-18, alt))
  const i = Math.max(1, KEYS.findIndex((k) => k[0] >= a))
  const [lo, hi] = [KEYS[i - 1], KEYS[i]]
  const f = (a - lo[0]) / (hi[0] - lo[0])
  const mix = (n: 1 | 2 | 3 | 4) => {
    const [x, y] = [rgb(lo[n]), rgb(hi[n])]
    return `rgb(${x.map((v, k) => Math.round(v + (y[k] - v) * f)).join(' ')})`
  }
  return { zenith: mix(1), mid: mix(2), horizon: mix(3), ground: mix(4) }
}

/* ---------- Projectie: x = azimut, y = hoogte ---------- */

export interface Projection {
  w: number
  h: number
  horizon: number
  /** Azimut in het midden van het beeld: 180 (zuid) of 0 (noord). */
  center: number
  maxAlt: number
  x: (az: number) => number
  y: (alt: number) => number
}

export function makeProjection(w: number, h: number, top: number, band: number, center: number, lat: number): Projection {
  const horizon = h - band - 28
  // Hoogste stand die zon of maan hier ooit bereikt, zodat seizoenen onderling vergelijkbaar blijven.
  const maxAlt = Math.min(90, 90 - Math.max(0, Math.abs(lat) - 28.6))
  const scale = (horizon - top) / maxAlt
  return {
    w,
    h,
    horizon,
    center,
    maxAlt,
    x: (az) => ((((az - center + 540) % 360) + 360) % 360) * (w / 360),
    // Onder de horizon wordt de schaal steeds verder samengedrukt, zonder knik bij de horizon.
    y: (alt) => (alt >= 0 ? horizon - alt * scale : horizon + band * (1 - Math.exp((alt * scale) / band))),
  }
}

/* ---------- Sterren ---------- */

/** Helderste sterren: naam, rechte klimming (uren), declinatie (graden), magnitude. */
const BRIGHT: [string, number, number, number][] = [
  ['Sirius', 6.752, -16.72, -1.46], ['Canopus', 6.399, -52.7, -0.74], ['Arcturus', 14.261, 19.18, -0.05],
  ['Wega', 18.616, 38.78, 0.03], ['Capella', 5.278, 46.0, 0.08], ['Rigel', 5.242, -8.2, 0.13],
  ['Procyon', 7.655, 5.22, 0.34], ['Betelgeuze', 5.919, 7.41, 0.5], ['Achernar', 1.629, -57.24, 0.46],
  ['Altair', 19.846, 8.87, 0.76], ['Aldebaran', 4.599, 16.51, 0.86], ['Antares', 16.49, -26.43, 1.06],
  ['Spica', 13.42, -11.16, 0.97], ['Pollux', 7.755, 28.03, 1.14], ['Fomalhaut', 22.961, -29.62, 1.16],
  ['Deneb', 20.69, 45.28, 1.25], ['Regulus', 10.139, 11.97, 1.39], ['', 7.577, 31.89, 1.58],
  ['', 5.419, 6.35, 1.64], ['', 5.438, 28.61, 1.65], ['', 5.604, -1.2, 1.69], ['', 5.679, -1.94, 1.77],
  ['', 5.533, -0.3, 2.23], ['', 5.796, -9.67, 2.09], ['', 11.062, 61.75, 1.79], ['', 11.031, 56.38, 2.37],
  ['', 11.897, 53.69, 2.44], ['', 12.257, 57.03, 3.31], ['', 12.9, 55.96, 1.77], ['', 13.399, 54.93, 2.27],
  ['', 13.792, 49.31, 1.86], ['Poolster', 2.53, 89.26, 1.98], ['', 0.675, 56.54, 2.23], ['', 0.153, 59.15, 2.27],
  ['', 0.945, 60.72, 2.47], ['', 1.43, 60.24, 2.68], ['', 1.907, 63.67, 3.38], ['', 0.14, 29.09, 2.06],
  ['', 1.162, 35.62, 2.05], ['', 2.065, 42.33, 2.26], ['', 3.405, 49.86, 1.79], ['', 23.08, 15.21, 2.49],
  ['', 23.063, 28.08, 2.42], ['', 0.22, 15.18, 2.83], ['', 12.443, -63.1, 0.77], ['', 12.795, -59.69, 1.25],
  ['', 12.519, -57.11, 1.64], ['', 14.66, -60.83, -0.27], ['', 14.064, -60.37, 0.61], ['', 11.818, 14.57, 2.13],
]

function randomStars(n: number): [string, number, number, number][] {
  let s = 20261221
  const r = () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
  return Array.from({ length: n }, () => ['', r() * 24, (Math.asin(2 * r() - 1) * 180) / Math.PI, 2.6 + 2.9 * Math.sqrt(r())])
}
const STARS = [...BRIGHT, ...randomStars(620)]

const RAD = Math.PI / 180
const smooth = (a: number, b: number, v: number) => {
  const f = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return f * f * (3 - 2 * f)
}

const siderealAngle = (t: number, lng: number) => (280.46061837 + 360.98564736629 * (t / 86400000 + 2440587.5 - 2451545) + lng) % 360

function starPosition(ra: number, dec: number, lst: number, sl: number, cl: number) {
  const H = (lst - ra * 15) * RAD
  const d = dec * RAD
  return {
    alt: Math.asin(sl * Math.sin(d) + cl * Math.cos(d) * Math.cos(H)) / RAD,
    az: Math.atan2(-Math.cos(d) * Math.sin(H), Math.sin(d) * cl - Math.cos(d) * Math.cos(H) * sl) / RAD,
  }
}

/** Heldere sterren met naam die nu boven de horizon staan, in beeldcoördinaten. */
export function namedStars(t: number, lat: number, lng: number, pr: Projection) {
  const lst = siderealAngle(t, lng)
  const [sl, cl] = [Math.sin(lat * RAD), Math.cos(lat * RAD)]
  return BRIGHT.filter(([name]) => name).flatMap(([name, ra, dec]) => {
    const { alt, az } = starPosition(ra, dec, lst, sl, cl)
    return alt > 2 ? [{ name, x: pr.x(az), y: pr.y(alt) }] : []
  })
}

/** Tekent lucht, sterren en grond. `tint` is de (geanimeerde) zonshoogte, `sun` de echte positie. */
export function drawSky(
  ctx: CanvasRenderingContext2D,
  pr: Projection,
  opts: { t: number; lat: number; lng: number; tint: number; sun: { azimuth: number; altitude: number }; labels: boolean },
) {
  const { w, h, horizon } = pr
  const pal = skyPalette(opts.tint)
  const g = ctx.createLinearGradient(0, 0, 0, horizon)
  g.addColorStop(0, pal.zenith)
  g.addColorStop(0.62, pal.mid)
  g.addColorStop(1, pal.horizon)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, horizon)

  // Strooilicht rond de zon: breed en laag bij schemering, klein en fel overdag.
  const glow = smooth(-14, -1, opts.tint) * (1 - 0.55 * smooth(4, 22, opts.tint))
  if (glow > 0.01) {
    const sx = pr.x(opts.sun.azimuth)
    const sy = Math.min(horizon, pr.y(opts.sun.altitude))
    const radius = Math.max(w * 0.34, 260)
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, w, horizon)
    ctx.clip()
    for (const cx of [sx - w, sx, sx + w]) {
      const low = 1 - smooth(2, 14, opts.tint)
      ctx.setTransform(ctx.getTransform().multiply(new DOMMatrix([1, 0, 0, 1 - 0.45 * low, cx, sy])))
      const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, radius)
      const color = low > 0.5 ? '255 196 128' : '255 240 210'
      rg.addColorStop(0, `rgb(${color} / ${0.5 * glow})`)
      rg.addColorStop(0.35, `rgb(${color} / ${0.17 * glow})`)
      rg.addColorStop(1, `rgb(${color} / 0)`)
      ctx.fillStyle = rg
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2)
      ctx.setTransform(ctx.getTransform().multiply(new DOMMatrix([1, 0, 0, 1 - 0.45 * low, cx, sy]).inverse()))
    }
    ctx.restore()
  }

  if (opts.tint < -3) {
    const lst = siderealAngle(opts.t, opts.lng)
    const [sl, cl] = [Math.sin(opts.lat * RAD), Math.cos(opts.lat * RAD)]
    ctx.font = '500 11px "Archivo Variable", sans-serif'
    for (const [name, ra, dec, mag] of STARS) {
      const visible = 1 - smooth(-6 - mag * 2.2, -3 - mag * 1.6, opts.tint)
      if (visible < 0.02) continue
      const { alt, az } = starPosition(ra, dec, lst, sl, cl)
      if (alt < 0.5) continue
      const [x, y] = [pr.x(az), pr.y(alt)]
      const haze = smooth(0, 12, alt)
      ctx.globalAlpha = visible * haze * Math.min(1, 1.05 - mag * 0.14)
      ctx.fillStyle = '#eaf0ff'
      ctx.beginPath()
      ctx.arc(x, y, Math.max(0.5, 1.75 - mag * 0.24), 0, 7)
      ctx.fill()
      if (name && opts.labels && y > 90 && x < w - 80) {
        ctx.globalAlpha = visible * haze * 0.62
        ctx.fillText(name, x + 7, y + 4)
      }
    }
    ctx.globalAlpha = 1
  }

  ctx.fillStyle = pal.ground
  ctx.fillRect(0, horizon, w, h - horizon)
}
