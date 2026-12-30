/*
 * Génère public/enseignes.json : identifiant officiel de station -> enseigne.
 *
 * Le flux du ministère ne publie pas le nom des stations. OpenStreetMap le connaît et
 * porte l'identifiant officiel dans « ref:FR:prix-carburants » : la jointure est donc
 * exacte, jamais devinée d'après la proximité. À relancer de temps en temps (npm run brands).
 */
import { writeFile } from 'node:fs/promises'

const OUT = new URL('../public/enseignes.json', import.meta.url)
const DOUBTFUL_KM = 1
const DATASET =
  'https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/prix-des-carburants-en-france-flux-instantane-v2'
const QUERY = `[out:json][timeout:90];
area["ISO3166-1"="FR"][admin_level=2]->.fr;
nwr["amenity"="fuel"]["ref:FR:prix-carburants"](area.fr);
out tags center;`

const ALIASES = {
  'E. Leclerc': 'E.Leclerc',
  Leclerc: 'E.Leclerc',
  'Total Energies': 'TotalEnergies',
  Élan: 'Elan',
  'La station U': 'Station U',
  'La Station U': 'Station U',
}

async function json(url, init) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(100_000) })
  if (!res.ok) throw new Error(`${res.status} sur ${new URL(url).host}`)
  return res.json()
}

function km(a, b) {
  const r = Math.PI / 180
  const h =
    Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
    Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}

const [official, osm] = await Promise.all([
  json(`${DATASET}/exports/json?select=id,geom`),
  json('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'User-Agent': 'gas-finder-fr/1.0' },
    body: new URLSearchParams({ data: QUERY }),
  }),
])

const byId = new Map()
for (const el of osm.elements)
  for (const ref of el.tags['ref:FR:prix-carburants'].split(/[;,]/)) byId.set(Number(ref.trim()), el)

const stations = {}
const doubtfulPositions = []
let named = 0
for (const { id, geom } of official.sort((a, b) => a.id - b.id)) {
  const el = byId.get(id)
  if (!el) continue
  const { brand, name, operator } = el.tags
  const raw = (brand && brand !== 'Independent' ? brand : name || operator)?.split(';')[0].trim()
  if (raw) {
    ;(stations[ALIASES[raw] ?? raw] ??= []).push(id)
    named++
  }
  if (geom && km(geom, el.center ?? el) > DOUBTFUL_KM) doubtfulPositions.push(id)
}

// Garde-fou : une réponse partielle d'Overpass ne doit pas écraser un bon fichier.
if (named < official.length * 0.9) throw new Error(`Seulement ${named}/${official.length} stations nommées, fichier inchangé.`)

await writeFile(OUT, JSON.stringify({
  generatedAt: new Date().toISOString().slice(0, 10),
  source: '© les contributeurs d’OpenStreetMap, licence ODbL',
  stations,
  doubtfulPositions,
}))
console.log(`${named}/${official.length} stations nommées, ${doubtfulPositions.length} positions à vérifier.`)
