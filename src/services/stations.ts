import { FUELS } from '../lib/fuels'
import { tidyCase } from '../lib/format'
import { distanceKm } from '../lib/geo'
import { toWallClock } from '../lib/time'
import type { FuelId, FuelPrice, LatLon, OpeningDay, Station } from '../lib/types'
import { FetchError, getJson } from './http'

/* Prix des carburants en France, flux instantané v2 : ministère de l'Économie, Licence Ouverte. */
const DATASET =
  'https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/prix-des-carburants-en-france-flux-instantane-v2'

const FIELDS = [
  'id', 'geom', 'adresse', 'cp', 'ville', 'pop', 'services_service', 'horaires', 'carburants_rupture_temporaire',
  ...FUELS.flatMap((f) => [`${f.id}_prix`, `${f.id}_maj`]),
].join(',')

type Raw = Record<string, unknown>

const text = (v: unknown) => (typeof v === 'string' ? v : '')

function parsePrice(value: unknown, updated: unknown): FuelPrice | null {
  const updatedAt = toWallClock(text(updated))
  // Un prix sans date, ou manifestement mal saisi (0,001 € ; 18 €), n'est pas présentable.
  if (typeof value !== 'number' || value < 0.3 || value > 5 || !updatedAt) return null
  return { value, updatedAt }
}

const clock = (v: unknown) => text(v).replace('.', ' h ')

export function parseOpening(raw: unknown): Pick<Station, 'automate24' | 'openingDays'> {
  try {
    const data = JSON.parse(text(raw)) as { '@automate-24-24'?: string; jour?: Raw | Raw[] }
    const openingDays = [data.jour ?? []].flat().map((d): OpeningDay => {
      const slots = [(d.horaire as Raw | Raw[] | undefined) ?? []]
        .flat()
        .filter((s) => s['@ouverture'] && s['@fermeture'])
        .map((s) => `${clock(s['@ouverture'])} – ${clock(s['@fermeture'])}`)
      const hours = d['@ferme'] === '1' ? 'Fermé' : slots.join(', ') || null
      return { day: text(d['@nom']), hours }
    })
    return { automate24: data['@automate-24-24'] === '1', openingDays }
  } catch {
    return { automate24: false, openingDays: [] }
  }
}

export function parseStation(raw: Raw): Station | null {
  const geom = raw.geom as { lat?: unknown; lon?: unknown } | null
  if (typeof raw.id !== 'number' || typeof geom?.lat !== 'number' || typeof geom.lon !== 'number') return null
  const shortages = text(raw.carburants_rupture_temporaire).split(';')
  return {
    id: raw.id,
    lat: geom.lat,
    lon: geom.lon,
    address: tidyCase(text(raw.adresse)),
    postcode: text(raw.cp),
    city: tidyCase(text(raw.ville)),
    motorway: raw.pop === 'A',
    services: Array.isArray(raw.services_service) ? raw.services_service.map(String) : [],
    ...parseOpening(raw.horaires),
    prices: Object.fromEntries(
      FUELS.map((f) => [f.id, parsePrice(raw[`${f.id}_prix`], raw[`${f.id}_maj`])]),
    ) as Record<FuelId, FuelPrice | null>,
    shortages: FUELS.filter((f) => shortages.includes(f.apiName)).map((f) => f.id),
  }
}

export interface StationBatch {
  center: LatLon
  radiusKm: number
  fetchedAt: number
  stations: Station[]
}

const TTL_MS = 10 * 60_000
const MAX_BATCHES = 8
const STORAGE_KEY = 'gasfinder.last-batch.v1'
let batches: StationBatch[] = []

const covers = (b: StationBatch, center: LatLon, radiusKm: number) =>
  distanceKm(b.center, center) + radiusKm <= b.radiusKm

/** Dernier relevé enregistré sur l'appareil, utilisé seulement si la source ne répond pas. */
function readStored(): StationBatch | null {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as StationBatch | null
  } catch {
    return null
  }
}

function remember(batch: StationBatch) {
  batches = [batch, ...batches].slice(0, MAX_BATCHES)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(batch))
  } catch {
    /* Stockage plein ou bloqué : le cache mémoire suffit. */
  }
}

export interface StationResult {
  batch: StationBatch
  /** Renseigné quand la source a échoué et que l'on ressert un relevé antérieur. */
  failure: FetchError | null
}

export async function loadStations(
  center: LatLon,
  radiusKm: number,
  { signal, force = false }: { signal?: AbortSignal; force?: boolean } = {},
): Promise<StationResult> {
  if (!force) {
    const stored = batches.length ? null : readStored()
    if (stored) batches = [stored]
    const hit = batches.find((b) => Date.now() - b.fetchedAt < TTL_MS && covers(b, center, radiusKm))
    if (hit) return { batch: hit, failure: null }
  }

  // Centre arrondi à ~1 km : meilleure réutilisation du cache, et la position exacte ne quitte pas l'appareil.
  const rounded = { lat: Math.round(center.lat * 100) / 100, lon: Math.round(center.lon * 100) / 100 }
  const wideRadius = Math.ceil(radiusKm + 2)
  const query = new URLSearchParams({
    select: FIELDS,
    where: `within_distance(geom, geom'POINT(${rounded.lon} ${rounded.lat})', ${wideRadius}km)`,
  })

  try {
    const rows = await getJson(`${DATASET}/exports/json?${query}`, signal)
    if (!Array.isArray(rows)) throw new FetchError('source', 'Format inattendu')
    const batch: StationBatch = {
      center: rounded,
      radiusKm: wideRadius,
      fetchedAt: Date.now(),
      stations: rows.map((r) => parseStation(r as Raw)).filter((s) => s !== null),
    }
    remember(batch)
    return { batch, failure: null }
  } catch (err) {
    if (!(err instanceof FetchError)) throw err
    const older = [...batches, readStored()].find((b) => b && covers(b, center, radiusKm))
    if (older) return { batch: older, failure: err }
    throw err
  }
}
