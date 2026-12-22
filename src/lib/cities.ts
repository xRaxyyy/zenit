import type { Place } from './astro.ts'

const NL = 'Europe/Amsterdam'
const c = (name: string, region: string, lat: number, lng: number, tz: string): Place => ({ name, region, lat, lng, tz })
const nl = (name: string, region: string, lat: number, lng: number) => c(name, region, lat, lng, NL)

export const CITIES: Place[] = [
  nl('Amsterdam', 'Noord-Holland', 52.37, 4.9),
  nl('Rotterdam', 'Zuid-Holland', 51.92, 4.48),
  nl('Den Haag', 'Zuid-Holland', 52.08, 4.31),
  nl('Utrecht', 'Utrecht', 52.09, 5.12),
  nl('Eindhoven', 'Noord-Brabant', 51.44, 5.48),
  nl('Groningen', 'Groningen', 53.22, 6.57),
  nl('Leeuwarden', 'Friesland', 53.2, 5.8),
  nl('Assen', 'Drenthe', 52.99, 6.56),
  nl('Emmen', 'Drenthe', 52.79, 6.9),
  nl('Zwolle', 'Overijssel', 52.52, 6.09),
  nl('Deventer', 'Overijssel', 52.25, 6.16),
  nl('Enschede', 'Overijssel', 52.22, 6.89),
  nl('Hengelo', 'Overijssel', 52.27, 6.79),
  nl('Apeldoorn', 'Gelderland', 52.21, 5.97),
  nl('Arnhem', 'Gelderland', 51.98, 5.91),
  nl('Nijmegen', 'Gelderland', 51.84, 5.86),
  nl('Doetinchem', 'Gelderland', 51.97, 6.29),
  nl('Winterswijk', 'Gelderland', 51.97, 6.72),
  nl('Groenlo', 'Gelderland', 52.04, 6.61),
  nl('Zutphen', 'Gelderland', 52.14, 6.2),
  nl('Ede', 'Gelderland', 52.05, 5.67),
  nl('Amersfoort', 'Utrecht', 52.16, 5.39),
  nl('Almere', 'Flevoland', 52.35, 5.26),
  nl('Lelystad', 'Flevoland', 52.52, 5.47),
  nl('Haarlem', 'Noord-Holland', 52.38, 4.64),
  nl('Alkmaar', 'Noord-Holland', 52.63, 4.75),
  nl('Den Helder', 'Noord-Holland', 52.96, 4.76),
  nl('Texel', 'Noord-Holland', 53.06, 4.8),
  nl('Leiden', 'Zuid-Holland', 52.16, 4.49),
  nl('Delft', 'Zuid-Holland', 52.01, 4.36),
  nl('Dordrecht', 'Zuid-Holland', 51.81, 4.67),
  nl('Breda', 'Noord-Brabant', 51.59, 4.78),
  nl('Tilburg', 'Noord-Brabant', 51.56, 5.09),
  nl('Den Bosch', 'Noord-Brabant', 51.69, 5.3),
  nl('Middelburg', 'Zeeland', 51.5, 3.61),
  nl('Vlissingen', 'Zeeland', 51.44, 3.57),
  nl('Venlo', 'Limburg', 51.37, 6.17),
  nl('Maastricht', 'Limburg', 50.85, 5.69),
  c('Antwerpen', 'België', 51.22, 4.4, 'Europe/Brussels'),
  c('Brussel', 'België', 50.85, 4.35, 'Europe/Brussels'),
  c('Gent', 'België', 51.05, 3.72, 'Europe/Brussels'),
  c('Berlijn', 'Duitsland', 52.52, 13.4, 'Europe/Berlin'),
  c('Keulen', 'Duitsland', 50.94, 6.96, 'Europe/Berlin'),
  c('Londen', 'Verenigd Koninkrijk', 51.51, -0.13, 'Europe/London'),
  c('Parijs', 'Frankrijk', 48.86, 2.35, 'Europe/Paris'),
  c('Madrid', 'Spanje', 40.42, -3.7, 'Europe/Madrid'),
  c('Lissabon', 'Portugal', 38.72, -9.14, 'Europe/Lisbon'),
  c('Rome', 'Italië', 41.9, 12.5, 'Europe/Rome'),
  c('Athene', 'Griekenland', 37.98, 23.73, 'Europe/Athens'),
  c('Wenen', 'Oostenrijk', 48.21, 16.37, 'Europe/Vienna'),
  c('Kopenhagen', 'Denemarken', 55.68, 12.57, 'Europe/Copenhagen'),
  c('Stockholm', 'Zweden', 59.33, 18.07, 'Europe/Stockholm'),
  c('Oslo', 'Noorwegen', 59.91, 10.75, 'Europe/Oslo'),
  c('Tromsø', 'Noorwegen', 69.65, 18.96, 'Europe/Oslo'),
  c('Longyearbyen', 'Spitsbergen', 78.22, 15.65, 'Arctic/Longyearbyen'),
  c('Reykjavik', 'IJsland', 64.15, -21.94, 'Atlantic/Reykjavik'),
  c('Istanbul', 'Turkije', 41.01, 28.98, 'Europe/Istanbul'),
  c('Paramaribo', 'Suriname', 5.85, -55.2, 'America/Paramaribo'),
  c('Willemstad', 'Curaçao', 12.11, -68.93, 'America/Curacao'),
  c('Oranjestad', 'Aruba', 12.52, -70.03, 'America/Aruba'),
  c('New York', 'Verenigde Staten', 40.71, -74.01, 'America/New_York'),
  c('Los Angeles', 'Verenigde Staten', 34.05, -118.24, 'America/Los_Angeles'),
  c('Rio de Janeiro', 'Brazilië', -22.91, -43.17, 'America/Sao_Paulo'),
  c('Kaapstad', 'Zuid-Afrika', -33.92, 18.42, 'Africa/Johannesburg'),
  c('Nairobi', 'Kenia', -1.29, 36.82, 'Africa/Nairobi'),
  c('Dubai', 'Verenigde Arabische Emiraten', 25.2, 55.27, 'Asia/Dubai'),
  c('Mumbai', 'India', 19.08, 72.88, 'Asia/Kolkata'),
  c('Singapore', 'Singapore', 1.35, 103.82, 'Asia/Singapore'),
  c('Jakarta', 'Indonesië', -6.2, 106.85, 'Asia/Jakarta'),
  c('Tokio', 'Japan', 35.68, 139.69, 'Asia/Tokyo'),
  c('Sydney', 'Australië', -33.87, 151.21, 'Australia/Sydney'),
  c('Auckland', 'Nieuw-Zeeland', -36.85, 174.76, 'Pacific/Auckland'),
]

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/ø/gi, 'o').toLowerCase()

export function searchCities(query: string): Place[] {
  const q = fold(query.trim())
  if (!q) return CITIES
  const score = (p: Place) => (fold(p.name).startsWith(q) ? 0 : fold(p.name).includes(q) ? 1 : fold(p.region).includes(q) ? 2 : 3)
  return CITIES.map((p) => [score(p), p] as const).filter(([s]) => s < 3).sort((a, b) => a[0] - b[0]).map(([, p]) => p)
}

export function placeFromCoords(lat: number, lng: number, tz: string): Place {
  const km = (p: Place) => Math.hypot((p.lat - lat) * 111, (p.lng - lng) * 111 * Math.cos((lat * Math.PI) / 180))
  const nearest = CITIES.reduce((a, b) => (km(b) < km(a) ? b : a))
  const near = km(nearest) < 30
  return { name: near ? nearest.name : 'Mijn locatie', region: near ? 'jouw locatie, bij benadering' : 'via je browser', lat, lng, tz }
}
