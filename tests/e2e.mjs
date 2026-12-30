/*
 * Parcours réels dans Edge ou Chrome, contre les vraies API. Prérequis : npm run build.
 * Usage : node tests/e2e.mjs [dossier-captures]
 */
import { existsSync, mkdirSync } from 'node:fs'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'

const shots = process.argv[2]
if (shots) mkdirSync(shots, { recursive: true })
const executablePath = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((p) => p && existsSync(p))

const server = await preview({ preview: { port: 4199, strictPort: true } })
const URL_ = 'http://localhost:4199/'
const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding'] })

const DESKTOP = { width: 1440, height: 900 }
const PHONE = { width: 360, height: 740, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
const LYON = { latitude: 45.7578, longitude: 4.832, accuracy: 20 }
const failures = []

async function scenario(name, { viewport = DESKTOP, geo = LYON, intercept }, run) {
  const context = await browser.createBrowserContext()
  try {
    if (geo) await context.overridePermissions(URL_, ['geolocation'])
    const page = await context.newPage()
    await page.emulateFocusedPage?.(true)
    await page.setViewport(viewport)
    if (geo) await page.setGeolocation(geo)
    else await page.evaluateOnNewDocument(() => {
      navigator.geolocation.getCurrentPosition = (_, ko) => setTimeout(() => ko({ code: 1, PERMISSION_DENIED: 1 }), 50)
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    if (intercept) {
      await page.setRequestInterception(true)
      page.on('request', (r) => intercept(r) || r.continue())
    }
    const t = {
      page,
      text: () => page.evaluate(() => document.body.innerText),
      see: (s) => page.waitForFunction((x) => document.body.innerText.includes(x), { timeout: 25000 }, s).catch(() => { throw new Error(`texte absent : « ${s} »`) }),
      ok: (cond, what) => { if (!cond) throw new Error(what) },
      click: async (label) => {
        const h = await page.waitForSelector(`::-p-aria([name="${label}"])`, { timeout: 8000 })
        await h.click()
      },
      radio: (label) => page.evaluate((l) => [...document.querySelectorAll('label')].find((x) => x.textContent.trim() === l).querySelector('input').click(), label),
      shot: async (id) => { if (shots) { await new Promise((r) => setTimeout(r, 1500)); await page.screenshot({ path: `${shots}/${id}.png` }) } },
      noOverflow: async () => { if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('défilement horizontal') },
      rows: () => page.$$eval('ol > li', (els) => els.map((e) => ({
        price: Number(e.querySelector('.price .sr-only')?.textContent.split(' ')[0].replace(',', '.')) || null,
        km: ((s) => (s.includes('km') ? parseFloat(s.replace(',', '.')) : parseFloat(s) / 1000))(e.querySelector('strong').textContent.trim()),
      }))),
    }
    await page.goto(URL_)
    await run(t)
    t.ok(!errors.length, `erreurs JS : ${errors.join(' | ')}`)
    console.log(`ok      ${name}`)
  } catch (e) {
    failures.push(name)
    console.log(`ÉCHEC   ${name} : ${e.message}`)
  } finally {
    await context.close()
  }
}

const isApi = (r) => r.url().includes('data.economie.gouv.fr')
const CORS = { 'Access-Control-Allow-Origin': '*' }
const ascending = (a) => a.every((x, i) => i === 0 || a[i - 1] <= x)

const all = [
  ['ordinateur : proche, moins chère, tri, carburant', {}, async (t) => {
    await t.see('Les moins chères'); await t.see('Votre plein'); await t.see('Lyon')
    await t.shot('desktop')
    const top = () => t.page.$$eval('section[aria-label^="Les "]', (g) => g.map((x) => `${x.getAttribute('aria-label')} ${x.querySelectorAll('li').length}`).join())
    t.ok((await top()) === 'Les moins chères 3', `haut de page : ${await top()}`)
    const prices = (await t.rows()).map((r) => r.price)
    t.ok(prices.length > 5 && ascending(prices), 'tri par prix par défaut, sans doublon ni trou')
    await t.radio('Plus proches'); let rows = await t.rows()
    t.ok(rows.length > 5 && ascending(rows.map((r) => r.km)), 'tri par distance'); t.ok((await top()) === 'Les plus proches 3', 'haut de page par distance')
    await t.radio('Moins chères'); rows = await t.rows()
    t.ok(ascending(rows.map((r) => r.price)), 'tri par prix')
    await t.radio('GPLc'); await t.see('Seulement avec un prix en GPLc'); await t.noOverflow()
  }],
  ['liens d’itinéraire vers les coordonnées de la station', {}, async (t) => {
    await t.see('Votre plein')
    await t.page.$eval('ol > li button[aria-label^="Itinéraire"]', (b) => b.click()); await t.see('Ouvrir l’itinéraire')
    const links = await t.page.$$eval('dialog a', (a) => a.map((x) => x.href))
    const coords = links.map((l) => decodeURIComponent(l).match(/(-?\d+\.\d+),(-?\d+\.\d+)/)?.[0])
    t.ok(links.length === 3 && coords[0] && new Set(coords).size === 1, `liens ${links}`)
    await t.shot('itineraire')
    // Le choix est confirmé à l'écran, puis la fenêtre se ferme ; le vrai lien est neutralisé.
    await t.page.evaluate(() => document.addEventListener('click', (e) => e.target.closest('dialog a') && e.preventDefault(), true))
    await t.page.$eval('dialog a', (a) => a.click()); await t.see('Ouverture…')
    await t.page.waitForFunction(() => !document.querySelector('dialog'), { timeout: 3000 })
    for (const how of ['Escape', 'Fermer']) {
      await t.page.$eval('ol > li button[aria-label^="Itinéraire"]', (b) => b.click()); await t.page.waitForSelector('dialog[open]')
      t.ok(await t.page.$eval('dialog', (d) => d.getAnimations().length > 0), 'ouverture sans animation')
      if (how === 'Escape') await t.page.keyboard.press('Escape'); else await t.page.$eval('dialog button', (b) => b.click())
      await t.page.waitForFunction(() => !document.querySelector('dialog'), { timeout: 3000 })
    }
    await t.page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
    await t.page.$eval('ol > li button[aria-label^="Itinéraire"]', (b) => b.click()); await t.page.waitForSelector('dialog[open]')
    t.ok(await t.page.$eval('dialog', (d) => d.getAnimations().length === 0), 'animations réduites non respectées')
    await t.page.keyboard.press('Escape'); await t.page.waitForFunction(() => !document.querySelector('dialog'), { timeout: 3000 })
  }],
  ['marqueur vers fiche, puis retour', {}, async (t) => {
    await t.see('Votre plein')
    await t.page.waitForSelector('.pin-top'); await t.page.$eval('.pin-top', (m) => m.click())
    await t.see('Prix au litre'); await t.see('Services')
    const covered = await t.page.$eval('article', (a) => { const b = a.parentElement.getBoundingClientRect(); for (let y = b.top + 5; y < b.bottom - 5; y += 10) if (!a.parentElement.contains(document.elementFromPoint(b.left + 100, y))) return y; return null })
    t.ok(covered === null, `fiche recouverte à y=${covered}`); await t.shot('fiche')
    await t.click('Toutes les stations'); t.ok(!(await t.text()).includes('Prix au litre'), 'fiche fermée')
  }],
  ['déplacer la carte, chercher la zone, revenir', {}, async (t) => {
    await t.see('Votre plein'); const m = t.page.mouse
    await m.move(1100, 700); await m.down(); await m.move(700, 300, { steps: 8 }); await new Promise((r) => setTimeout(r, 150)); await m.up()
    await t.click('Chercher dans cette zone'); await t.see('dans la zone affichée'); await t.see('Les moins chères de la zone'); await t.shot('zone')
    const outside = await t.page.$$eval('.pin', (ps) => { const b = document.querySelector('[role=region]').getBoundingClientRect(); return ps.filter((p) => { const r = p.getBoundingClientRect(); return r.x < b.left - 1 || r.x > b.right + 1 || r.y < b.top - 1 || r.y > b.bottom + 1 }).length })
    t.ok(outside === 0, `${outside} station(s) hors de la zone affichée`)
    await t.click('Revenir autour de ma position'); await t.see('à moins de 10\u00a0km')
  }],
  ['volume du plein et rayon', {}, async (t) => {
    await t.see('Votre plein'); const before = await t.page.$eval('details dl, details p', (e) => e.textContent)
    await t.page.click('summary'); await t.page.focus('#litres'); await t.page.keyboard.press('End'); await t.see('100 L')
    const after = await t.page.$eval('details dl, details p', (e) => e.textContent)
    t.ok(before !== after, 'total inchangé')
    await t.radio('50 km'); await t.see('à moins de 50\u00a0km'); await t.shot('rayon50')
  }],
  ['meilleur prix par secteur, dans l’Essonne', { viewport: PHONE, geo: { latitude: 48.7309, longitude: 2.2713, accuracy: 20 } }, async (t) => {
    await t.see('Le moins cher par secteur')
    await t.page.waitForFunction(() => document.querySelectorAll('[aria-labelledby=areas-title] li .price').length === 4, { timeout: 25000 })
    const rows = await t.page.$$eval('[aria-labelledby=areas-title] li', (l) => l.map((x) => [x.getAttribute('aria-label'), Number(x.querySelector('.price .sr-only').textContent.split(' ')[0].replace(',', '.'))]))
    if (shots) console.log(JSON.stringify(rows))
    t.ok(rows[0][0] === 'Votre ville : Massy' && rows[1][0].startsWith('Ville voisine') && rows[2][0] === 'Département : Essonne' && rows[3][0] === 'Région : Île-de-France', JSON.stringify(rows))
    t.ok(rows[2][1] <= rows[0][1] && rows[3][1] <= rows[2][1], 'la région doit être au plus au prix du département, lui-même au plus à celui de la ville')
    // Référence indépendante du code de l'application.
    const since = new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10)
    const q = new URLSearchParams({ select: 'min(e10_prix) as p', where: `departement="Essonne" and e10_prix>=0.3 and e10_maj>=date'${since}'` })
    const ref = await (await fetch(`https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/prix-des-carburants-en-france-flux-instantane-v2/records?${q}`)).json()
    t.ok(ref.results[0].p === rows[2][1], `Essonne : ${rows[2][1]} affiché, ${ref.results[0].p} attendu`)
    await t.noOverflow(); await t.click('Agrandir la liste'); await t.page.$eval('#areas-title', (e) => e.scrollIntoView()); await t.shot('secteurs')
    await t.page.$eval('[aria-label^="Région"] button', (b) => b.click()); await t.see('Prix au litre'); await t.page.waitForSelector('.pin-selected'); await t.shot('secteur-fiche')
    t.ok(await t.page.evaluate(() => { const p = document.querySelector('.pin-selected .pin-tag').getBoundingClientRect(); const z = document.querySelector('[aria-label="Zoom avant"]').getBoundingClientRect(); return p.right <= z.left }), 'étiquette sous les boutons de zoom')
    await t.click('Toutes les stations'); await t.see('Le moins cher par secteur')
    await t.radio('GPLc'); await t.see('Le moins cher par secteur en GPLc')
  }],
  ['refus, puis code postal', { geo: null }, async (t) => {
    await t.see('Géolocalisation refusée'); await t.shot('refus')
    await t.page.click('#place-search'); await t.page.type('#place-search', '13100'); await t.see('Aix-en-Provence'); await t.shot('recherche')
    await t.page.keyboard.press('Enter'); await t.see('Votre plein')
    t.ok((await t.page.$eval('#place-search', (i) => i.value)).includes('Aix'), 'lieu affiché')
    t.ok(!(await t.text()).includes('refusée'), 'avertissement encore visible')
  }],
  ['téléphone', { viewport: PHONE }, async (t) => {
    await t.see('Les moins chères'); await t.noOverflow(); await new Promise((r) => setTimeout(r, 600))
    const bottom = await t.page.$eval('section[aria-label^="Les moins"]', (e) => e.getBoundingClientRect().bottom)
    t.ok(bottom <= PHONE.height, `les 3 stations dépassent de l’écran (${bottom})`); await t.shot('mobile')
    await t.click('Agrandir la liste'); await t.shot('mobile-liste')
    await t.click('Réduire la liste'); await t.shot('mobile-carte')
    await t.page.waitForSelector('.pin-top'); await t.page.$eval('.pin-top', (m) => m.click()); await t.see('Prix au litre'); await t.noOverflow(); await t.shot('mobile-fiche')
  }],
  ['téléphone, itinéraire', { viewport: PHONE }, async (t) => {
    await t.see('Les moins chères')
    await t.page.$eval('button[aria-label^="Itinéraire"]', (b) => b.click()); await t.see('Ouvrir l’itinéraire'); await t.shot('mobile-itineraire')
    await t.page.evaluate(() => document.addEventListener('click', (e) => e.target.closest('dialog a') && e.preventDefault(), true))
    await t.page.$$eval('dialog a', (a) => a[1].click()); await new Promise((r) => setTimeout(r, 300))
    if (shots) await t.page.screenshot({ path: `${shots}/mobile-choix.png` })
  }],
  ['source en panne (HTTP 503)', { intercept: (r) => isApi(r) && (r.respond({ status: 503, headers: CORS, body: '' }), true) }, async (t) => {
    await t.see('Données indisponibles'); t.ok(!(await t.page.$('.pin')), 'marqueurs présents sans données'); await t.shot('panne')
  }],
  ['panne pendant l’usage : dernier relevé, annoncé comme tel', { intercept: (r) => isApi(r) && r.frame().down && (r.respond({ status: 503, headers: CORS, body: '' }), true) }, async (t) => {
    await t.see('Votre plein'); t.page.mainFrame().down = true
    await t.click('Actualiser les données'); await t.see('Le service officiel ne répond pas'); await t.see('dernier relevé enregistré'); await t.see('Votre plein')
  }],
  ['erreur de connexion', { intercept: (r) => isApi(r) && (r.abort('internetdisconnected'), true) }, async (t) => t.see('Connexion impossible')],
  ['hors de France', { geo: { latitude: 40.4168, longitude: -3.7038, accuracy: 20 } }, async (t) => t.see('Aucune station à proximité')],
  ['position approximative', { geo: { ...LYON, accuracy: 8000 } }, async (t) => t.see('à 8 km près')],
]

// Quatre à la fois : rapide, sans saturer la machine ni les API publiques.
const queue = [...all]
await Promise.all(Array.from({ length: 4 }, async () => { for (let s; (s = queue.shift()); ) await scenario(...s) }))
await browser.close()
await server.close()
console.log(failures.length ? `${failures.length} échec(s)` : `${all.length} parcours réussis`)
process.exit(failures.length ? 1 : 0)
