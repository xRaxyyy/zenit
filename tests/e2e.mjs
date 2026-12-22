// Browsercontrole. Start eerst de app (npm run dev -- --port 5199) en draai dan: npm run test:e2e
// Zet CHROME op een eigen Chromium-pad als de browser van Playwright niet geïnstalleerd is.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const URL = process.env.URL ?? 'http://localhost:5199/'
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined })
const desktop = { viewport: { width: 1440, height: 900 } }
const mobile = { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }
const tablet = { viewport: { width: 820, height: 1180 } }
const shot = (n) => ({ path: `tests/shots/${n}.png` })

async function open(ctx, { at, place } = {}) {
  const context = await browser.newContext({ timezoneId: 'Europe/Amsterdam', locale: 'nl-NL', ...ctx })
  const page = await context.newPage()
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !m.text().includes('Reduced Motion enabled') && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))
  if (at) await page.clock.setFixedTime(new Date(at))
  if (place) await page.addInitScript((p) => localStorage.getItem('zenit.plaats') ?? localStorage.setItem('zenit.plaats', p), JSON.stringify(place))
  await page.goto(URL)
  await page.waitForSelector('[data-testid=sun]')
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(900)
  return { page, context, errors }
}
// Scrollt door de pagina zodat alles wat bij het scrollen binnenkomt ook echt verschijnt.
async function tour(page) {
  const h = await page.evaluate(() => document.documentElement.scrollHeight)
  for (let y = 0; y < h; y += 420) { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(110) }
  await page.waitForTimeout(1500)
  const hidden = await page.evaluate(() => [...document.querySelectorAll('.panel-wrap, .moments li')].filter((e) => getComputedStyle(e).opacity !== '1').length)
  assert.equal(hidden, 0, 'niet alles is verschenen')
}
async function sane({ page, context, errors }) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  assert.equal(over, 0, 'horizontaal scrollen')
  assert.deepEqual(errors, [], 'console')
  await context.close()
}
const text = (p, id) => p.getByTestId(id).innerText()
const minutes = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m }
const AMS = { name: 'Amsterdam', region: 'Noord-Holland', lat: 52.37, lng: 4.9, tz: 'Europe/Amsterdam' }

const tests = {
  async 'live klok tikt en springt niet in breedte'() {
    const s = await open(desktop)
    const widths = new Set(); const seen = new Set()
    for (let i = 0; i < 8; i++) {
      seen.add(await text(s.page, 'clock'))
      widths.add(await s.page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('[data-testid=clock]')); return Math.round(r.getBoundingClientRect().width) }))
      await s.page.waitForTimeout(400)
    }
    assert.ok(seen.size >= 3, 'klok staat stil'); assert.equal(widths.size, 1, `breedtes ${[...widths]}`)
    await sane(s)
  },
  async 'tijdschuif slepen, toetsen en terug naar nu'() {
    const s = await open(desktop, { at: '2026-12-22T08:40:00Z', place: AMS }); const { page } = s
    const box = await page.locator('.scrub').boundingBox()
    const sunX = () => page.getByTestId('sun').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).e)
    const x0 = await sunX()
    await page.mouse.move(box.x + box.width * 0.4, box.y + 22); await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.75, box.y + 22, { steps: 12 })
    // De kleur mag tijdens het slepen niet achterblijven bij de zonnestand.
    const ground = () => page.evaluate(() => document.documentElement.style.getPropertyValue('--ground'))
    for (let i = 0; i < 40; i++) await page.mouse.move(box.x + box.width * (0.76 - (i % 2) * 0.001), box.y + 22)
    const during = (await ground()).match(/\d+/g).map(Number)
    await page.mouse.move(box.x + box.width * 0.75, box.y + 22); await page.waitForTimeout(700)
    const settled = (await ground()).match(/\d+/g).map(Number)
    assert.ok(during.every((v, i) => Math.abs(v - settled[i]) <= 4), `kleur loopt achter: ${during} / ${settled}`)
    await page.screenshot(shot('schuif'))
    await page.mouse.up()
    const m = minutes(await text(page, 'clock'))
    assert.ok(Math.abs(m - 18 * 60) <= 2, `schuif op 75% geeft ${m}`)
    assert.ok((await sunX()) > x0 + 200, 'zon beweegt mee')
    await page.keyboard.press('ArrowRight'); assert.equal(minutes(await text(page, 'clock')), m + 1)
    await page.keyboard.press('End'); assert.match(await text(page, 'clock'), /^23:59/)
    await page.getByRole('button', { name: 'Terug naar nu' }).click()
    await page.waitForTimeout(1600)
    assert.equal(await text(page, 'clock'), '09:40:00')
    assert.equal(await page.getByRole('button', { name: 'Terug naar nu' }).count(), 0)
    await sane(s)
  },
  async 'zon zelf verslepen'() {
    const s = await open(desktop, { at: '2026-06-21T10:00:00Z', place: AMS }); const { page } = s
    const c = page.locator('[data-testid=sun] circle').first(); const b = await c.boundingBox()
    const [x, y] = [b.x + b.width / 2, b.y + b.height / 2]
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 250, y + 60, { steps: 8 }); await page.mouse.up()
    assert.ok(minutes(await text(page, 'clock')) > 13 * 60)
    await sane(s)
  },
  async 'zon en maan ook hoog aan de hemel te pakken'() {
    for (const [id, at] of [['sun', '2026-06-21T11:40:00Z'], ['moon', '2026-12-22T21:30:00Z']]) {
      const s = await open(desktop, { at, place: AMS }); const { page } = s
      const before = await text(page, 'clock')
      const b = await page.locator(`[data-testid=${id}] circle`).first().boundingBox()
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down()
      await page.mouse.move(b.x + b.width / 2 - 200, b.y + 100, { steps: 6 }); await page.mouse.up()
      assert.notEqual(await text(page, 'clock'), before, `${id} niet te pakken`)
      await sane(s)
    }
  },
  async 'zonnetijden klikken en hover op kaart'() {
    const s = await open(desktop, { at: '2026-12-22T08:40:00Z', place: AMS }); const { page } = s
    const card = page.locator('.card').first(); await card.scrollIntoViewIfNeeded()
    const bg = () => card.evaluate((e) => getComputedStyle(e).backgroundColor + getComputedStyle(e).transform)
    const before = await bg(); await card.hover(); await page.waitForTimeout(400)
    assert.notEqual(await bg(), before, 'geen hover-state')
    await page.screenshot(shot('hover-kaart'))
    await page.getByRole('button', { name: /Zonsondergang/ }).click(); await page.waitForTimeout(1500)
    assert.match(await text(page, 'clock'), /^16:(29|30)/)
    await sane(s)
  },
  async 'jaargrafiek: hover, klik, toetsenbord, jaarwissel'() {
    const s = await open(desktop, { at: '2026-12-22T08:40:00Z', place: AMS }); const { page } = s
    assert.match(await text(page, 'countdown'), /^181 dagen/)
    const chart = page.getByTestId('chart'); await chart.scrollIntoViewIfNeeded()
    const b = await chart.boundingBox(); const x = b.x + 44 + (b.width - 54) * (171 / 364)
    await page.mouse.move(x, b.y + 150); assert.match(await text(page, 'tooltip'), /21 juni[\s\S]*16u 4\dm[\s\S]*05:1\d – 22:0\d[\s\S]*9u 0\dm langer dan vandaag/)
    const left = () => page.getByTestId('tooltip').evaluate((e) => e.getBoundingClientRect().left)
    const from = await left(); await page.waitForTimeout(60); const mid = await left(); await page.waitForTimeout(900); const end = await left()
    assert.ok(from > mid && mid > end, `venster glijdt niet: ${from} ${mid} ${end}`)
    assert.ok(Math.abs(end + 160 - x) < 3, 'venster staat niet boven de lijn')
    await page.screenshot(shot('grafiek-hover'))
    await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(1300)
    assert.equal(await page.evaluate(() => scrollY), 0)
    assert.ok((await page.locator('header').innerText()).includes('21 juni 2026'))
    await page.screenshot(shot('gekozen-dag'))
    await chart.focus(); await page.keyboard.press('ArrowRight'); assert.match(await text(page, 'tooltip'), /22 juni/)
    await page.getByRole('button', { name: 'Volgend jaar' }).click(); assert.equal(await text(page, 'year'), '2027')
    assert.match(await page.locator('.moments').innerText(), /20 maart[\s\S]*21 juni[\s\S]*23 september[\s\S]*22 december/)
    await sane(s)
  },
  async 'richtkruis leest af en lockt op de maan'() {
    const s = await open(desktop, { at: '2026-12-22T21:30:00Z', place: AMS }); const { page } = s
    await page.mouse.move(900, 300); const label = page.getByTestId('reticle')
    assert.match(await label.textContent(), /225,0° ZW, hoogte 41,0°/)
    const b = await page.locator('[data-testid=moon] circle').first().boundingBox()
    await page.mouse.move(b.x + b.width / 2 + 9, b.y + b.height / 2 + 6)
    assert.match(await label.textContent(), /Maan.*hoogte 62,4°/)
    await page.mouse.move(700, 535); await page.waitForTimeout(400); await page.screenshot(shot('richtkruis'))
    await sane(s)
  },
  async 'vaste balk, navigatie en scroll-zoom'() {
    const s = await open(desktop, { at: '2026-12-22T14:55:00Z', place: AMS }); const { page } = s
    assert.equal(await page.getByTestId('topbar').count(), 0)
    await page.mouse.move(700, 400); await page.mouse.wheel(0, 420); await page.waitForTimeout(700)
    await page.screenshot(shot('scroll'))
    await page.getByTestId('topbar').getByRole('button', { name: 'Jaar' }).click(); await page.waitForTimeout(1500)
    const top = await page.evaluate(() => document.getElementById('jaar').getBoundingClientRect().top)
    assert.ok(top > 50 && top < 140, `kop op ${top}`)
    await page.getByTestId('topbar').getByRole('button', { name: 'Hemel' }).click(); await page.waitForTimeout(1500)
    assert.equal(await page.getByTestId('topbar').count(), 0)
    await sane(s)
  },
  async 'minder beweging: alles direct zichtbaar'() {
    const s = await open({ ...desktop, reducedMotion: 'reduce' }, { at: '2026-12-22T14:55:00Z', place: AMS })
    assert.equal(await s.page.evaluate(() => [...document.querySelectorAll('.panel-wrap, .moments li')].filter((e) => getComputedStyle(e).opacity !== '1').length), 0)
    await sane(s)
  },
  async 'maandtabel vouwt vloeiend uit en stuurt de grafiek'() {
    for (const [dev, ctx] of [['desktop', desktop], ['mobiel', mobile]]) {
      const s = await open(ctx, { at: '2026-12-22T14:55:00Z', place: AMS }); const { page } = s
      const fold = page.locator('.fold'); await fold.scrollIntoViewIfNeeded(); await page.waitForTimeout(900)
      const height = () => page.evaluate(() => document.querySelector('.months')?.parentElement.getBoundingClientRect().height ?? 0)
      await fold.click(); await page.waitForTimeout(90); const mid = await height(); await page.waitForTimeout(1300); const full = await height()
      assert.ok(mid > 0 && mid < full - 20 && full > 500, `hoogte ${mid} / ${full}`)
      const row = page.locator('.months tbody tr').nth(5); await row.scrollIntoViewIfNeeded()
      if (dev === 'desktop') { await row.hover(); assert.match(await text(page, 'tooltip'), /1 juni/); await page.waitForTimeout(600) }
      await page.evaluate(() => document.querySelector('.chart').scrollIntoView({ block: 'start' })); await page.waitForTimeout(1900); await page.screenshot(shot(`grafiek-${dev}`))
      await fold.scrollIntoViewIfNeeded(); await page.evaluate(() => document.querySelector('.fold').scrollIntoView({ block: 'center' })); await page.waitForTimeout(500); await page.screenshot(shot(`tabel-${dev}`))
      await fold.click(); await page.waitForTimeout(1000); assert.equal(await height(), 0)
      await sane(s)
    }
  },
  async 'eigen scrollbalk: pagina en plaatsenlijst'() {
    const s = await open(desktop, { at: '2026-12-22T14:55:00Z', place: AMS }); const { page } = s
    assert.equal(await page.evaluate(() => innerWidth - document.documentElement.clientWidth), 0, 'browserbalk nog zichtbaar')
    const grab = async (id, dy) => {
      const b = await page.locator(`[data-testid=${id}] .scrollbar-thumb`).boundingBox()
      await page.mouse.move(b.x + b.width / 2, b.y + 15); await page.mouse.down()
      await page.mouse.move(b.x + b.width / 2, b.y + 15 + dy, { steps: 6 })
      if (id === 'scrollbar-list') await page.screenshot(shot('scrollbalk-lijst'))
      await page.mouse.up(); await page.waitForTimeout(100)
      const after = await page.locator(`[data-testid=${id}] .scrollbar-thumb`).boundingBox()
      assert.ok(Math.abs(after.y - b.y - dy) < 2, `${id}: greep volgt de muis niet`)
    }
    await grab('scrollbar-page', 200); assert.ok(await page.evaluate(() => scrollY) > 300)
    await page.screenshot(shot('scrollbalk-pagina'))
    await page.mouse.click(1434, 890); await page.waitForTimeout(200)
    assert.ok(await page.evaluate(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 2), 'klik op de baan')
    await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(600)
    await page.locator('.btn-place').click(); await page.waitForTimeout(400)
    await grab('scrollbar-list', 90)
    assert.ok(await page.evaluate(() => document.querySelector('[role=listbox]').scrollTop) > 200)
    await page.getByRole('combobox').fill('tok'); await page.waitForTimeout(200)
    assert.equal(await page.getByTestId('scrollbar-list').getAttribute('data-hidden'), 'true')
    await sane(s)
  },
  async 'locatie geweigerd: Amsterdam als fallback'() {
    const s = await open(desktop)
    await s.page.getByText('Locatie niet beschikbaar, Amsterdam wordt getoond').waitFor()
    await sane(s)
  },
  async 'locatie toegestaan'() {
    const s = await open({ ...mobile, geolocation: { latitude: 52.51, longitude: 6.1 }, permissions: ['geolocation'] })
    await s.page.locator('.btn-place', { hasText: 'Zwolle' }).waitFor()
    await sane(s)
  },
  async 'stad zoeken, andere tijdzone dan de browser'() {
    const s = await open(desktop, { at: '2026-12-22T08:40:00Z', place: AMS }); const { page } = s
    await page.locator('.btn-place').click(); await page.getByRole('combobox').fill('tok')
    await page.waitForTimeout(300); await page.screenshot(shot('zoeken')); await page.keyboard.press('Enter')
    await page.waitForTimeout(600); assert.equal(await text(page, 'clock'), '17:40:00')
    assert.match(await page.getByRole('button', { name: /Zonsopkomst/ }).innerText(), /06:4\d/)
    await page.reload(); await page.locator('.btn-place', { hasText: 'Tokio' }).waitFor()
    await sane(s)
  },
}

const scenes = [
  ['nacht', '2026-12-22T21:30:00Z', AMS], ['schemering', '2026-12-22T07:15:00Z', AMS], ['goud', '2026-12-22T14:55:00Z', AMS],
  ['dag', '2026-06-21T11:40:00Z', AMS], ['poolnacht', '2026-12-22T11:00:00Z', { name: 'Tromsø', region: 'Noorwegen', lat: 69.65, lng: 18.96, tz: 'Europe/Oslo' }],
  ['sydney', '2026-12-22T01:00:00Z', { name: 'Sydney', region: 'Australië', lat: -33.87, lng: 151.21, tz: 'Australia/Sydney' }],
]
for (const [name, at, place] of scenes)
  for (const [dev, ctx] of [['desktop', desktop], ['mobiel', mobile]])
    tests[`beeld ${name} ${dev}`] = async () => {
      const s = await open(ctx, { at, place })
      await s.page.screenshot(shot(`${name}-${dev}`))
      if (name === 'nacht' || name === 'dag') {
        await tour(s.page)
        for (const id of ['dag', 'jaar']) {
          await s.page.evaluate((x) => document.getElementById(x).scrollIntoView(), id); await s.page.waitForTimeout(1300)
          await s.page.screenshot(shot(`${name}-${dev}-${id}`))
        }
      }
      await sane(s)
    }
tests['beeld tablet'] = async () => {
  const s = await open(tablet, { at: scenes[2][1], place: AMS })
  await tour(s.page); await s.page.evaluate(() => document.getElementById('jaar').scrollIntoView()); await s.page.waitForTimeout(1300)
  await s.page.screenshot(shot('tablet')); await sane(s)
}

let failed = 0
const queue = Object.entries(tests).filter(([name]) => !process.argv[2] || name.includes(process.argv[2]))
await Promise.all(Array.from({ length: 7 }, async () => {
  for (let next; (next = queue.shift()); ) {
    try { await next[1](); console.log('ok  ', next[0]) } catch (e) { failed++; console.log('FOUT', next[0], '\n    ', String(e.message).split('\n').slice(0, 8).join('\n     ')) }
  }
}))
await browser.close()
process.exit(failed ? 1 : 0)
