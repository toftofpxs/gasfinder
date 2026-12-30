import type { LatLon, Place } from '../lib/types'
import { getJson } from './http'

/* Service de géocodage de la Géoplateforme (IGN), adossé à la Base Adresse Nationale. */
const API = 'https://data.geopf.fr/geocodage'
/* API Découpage administratif : seule à relier un code postal à toutes ses communes (13100 → Aix-en-Provence). */
const COMMUNES = 'https://geo.api.gouv.fr/communes'

interface RawCommune {
  nom: string
  centre: { coordinates: [number, number] }
  population?: number
  departement?: { nom: string }
}

async function searchPostcode(postcode: string, signal?: AbortSignal): Promise<Place[]> {
  const params = new URLSearchParams({ codePostal: postcode, fields: 'nom,centre,population,departement' })
  const found = (await getJson(`${COMMUNES}?${params}`, signal)) as RawCommune[]
  return found
    .sort((a, b) => (b.population ?? 0) - (a.population ?? 0))
    .slice(0, 5)
    .map((c) => ({
      lon: c.centre.coordinates[0],
      lat: c.centre.coordinates[1],
      label: c.nom,
      detail: [postcode, c.departement?.nom].filter(Boolean).join(', '),
    }))
}

interface Feature {
  geometry: { coordinates: [number, number] }
  properties: { label: string; name?: string; type: string; city?: string; postcode?: string; context?: string }
}

const features = async (url: string, signal?: AbortSignal) =>
  ((await getJson(url, signal)) as { features?: Feature[] }).features ?? []

export async function searchPlaces(input: string, signal?: AbortSignal): Promise<Place[]> {
  const q = input.trim()
  if (q.length < 3) return []
  if (/^\d{5}$/.test(q)) {
    const communes = await searchPostcode(q, signal)
    if (communes.length) return communes
  }
  const params = new URLSearchParams({ q, autocomplete: '1', limit: '5' })
  const found = await features(`${API}/search?${params}`, signal)
  return found.map(({ geometry, properties: p }) => ({
    lon: geometry.coordinates[0],
    lat: geometry.coordinates[1],
    label: p.label,
    detail: p.type === 'municipality' ? [p.postcode, p.context?.split(', ')[1]].filter(Boolean).join(', ') : undefined,
  }))
}

interface Area {
  code: string
  name: string
}

export interface Commune {
  name: string
  department: Area
  region: Area
}

/** Commune, département et région contenant ce point ; `null` hors de France. */
export async function findCommune({ lat, lon }: LatLon, signal?: AbortSignal): Promise<Commune | null> {
  const params = new URLSearchParams({ lat: lat.toFixed(3), lon: lon.toFixed(3), fields: 'nom,departement,region' })
  type Raw = { nom: string; departement?: { code: string; nom: string }; region?: { code: string; nom: string } }
  const [c] = (await getJson(`${COMMUNES}?${params}`, signal)) as Raw[]
  if (!c?.departement || !c.region) return null
  return {
    name: c.nom,
    department: { code: c.departement.code, name: c.departement.nom },
    region: { code: c.region.code, name: c.region.nom },
  }
}

/** Nom de la commune ; `null` si le service ne répond pas (l'application reste utilisable). */
export async function describePosition({ lat, lon }: LatLon, signal?: AbortSignal): Promise<string | null> {
  try {
    const params = new URLSearchParams({ lat: lat.toFixed(3), lon: lon.toFixed(3), limit: '1' })
    const [first] = await features(`${API}/reverse?${params}`, signal)
    return first?.properties.city ?? null
  } catch {
    return null
  }
}
