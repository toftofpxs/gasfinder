import { distanceKm } from './geo'
import { ageInDays } from './time'
import type { FuelId, LatLon, PriceLevel, SortKey, Station, StationView } from './types'

/** Au-delà, un prix reste affiché avec sa date mais ne peut plus être « le moins cher ». */
export const MAX_RANKED_AGE_DAYS = 30

export type NameLookup = (id: number) => { name: string | null; doubtful: boolean }

export function buildViews(
  stations: Station[],
  fuel: FuelId,
  origin: LatLon | null,
  lookup: NameLookup,
  now = new Date(),
): StationView[] {
  const views = stations.map((s): StationView => {
    const { name, doubtful } = lookup(s.id)
    const price = s.prices[fuel]
    return {
      ...s,
      name: name ?? 'Station-service',
      unnamed: !name,
      doubtfulPosition: doubtful,
      distanceKm: origin && distanceKm(origin, s),
      price,
      shortage: s.shortages.includes(fuel),
      outdated: price !== null && ageInDays(price.updatedAt, now) > MAX_RANKED_AGE_DAYS,
      level: null,
    }
  })
  const level = priceLevels(views.filter(isRankable).map((v) => v.price!.value))
  for (const v of views) if (isRankable(v)) v.level = level(v.price!.value)
  return views
}

export const isRankable = (v: StationView) => v.price !== null && !v.outdated

/** Niveaux relatifs aux stations affichées : quart le moins cher, quart le plus cher. */
export function priceLevels(values: number[]): (value: number) => PriceLevel {
  const sorted = [...values].sort((a, b) => a - b)
  const low = sorted[Math.floor((sorted.length - 1) * 0.25)] ?? 0
  const high = sorted[Math.ceil((sorted.length - 1) * 0.75)] ?? 0
  if (sorted.length < 3 || sorted[0] === sorted.at(-1)) return () => 'mid'
  return (v) => (v <= low && low < high ? 'low' : v >= high && low < high ? 'high' : 'mid')
}

const byDistance = (a: StationView, b: StationView) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0)

function byPrice(a: StationView, b: StationView): number {
  // Prix classables, puis prix trop anciens, puis stations sans prix.
  const rank = (v: StationView) => (isRankable(v) ? 0 : v.price ? 1 : 2)
  return rank(a) - rank(b) || (a.price?.value ?? 0) - (b.price?.value ?? 0) || byDistance(a, b)
}

export const sortViews = (views: StationView[], key: SortKey) =>
  [...views].sort(key === 'price' ? byPrice : byDistance)

export function findNearest(views: StationView[]): StationView | null {
  const located = views.filter((v) => v.distanceKm !== null)
  return located.length ? located.reduce((best, v) => (byDistance(v, best) < 0 ? v : best)) : null
}

/** À prix égal, la plus proche l'emporte. */
export function findCheapest(views: StationView[]): StationView | null {
  const ranked = views.filter(isRankable)
  return ranked.length ? ranked.reduce((best, v) => (byPrice(v, best) < 0 ? v : best)) : null
}

/** « ST-GENIS LAVAL », « Saint-Genis-Laval » et « Lyon 3e Arrondissement » / « Lyon » doivent se reconnaître. */
export const cityKey = (name: string) =>
  name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/\d+\s*(er|e|eme)?\b|\barrondissement\b|\bcedex\b/g, ' ')
    .replace(/[^a-z]+/g, ' ')
    .trim()
    .replace(/\bst\b/g, 'saint')
    .replace(/\bste\b/g, 'sainte')

/** Meilleur prix de la commune, et de la commune voisine : celle de la station extérieure la plus proche. */
export function bestByCity(views: StationView[], city: string) {
  const ranked = views.filter(isRankable)
  const inCity = (key: string) => findCheapest(ranked.filter((v) => cityKey(v.city) === key))
  const own = cityKey(city)
  const closest = findNearest(ranked.filter((v) => v.city && cityKey(v.city) !== own))
  return { own: inCity(own), neighbour: closest && inCity(cityKey(closest.city)) }
}

export interface Savings {
  nearestTotal: number
  cheapestTotal: number
  /** Positif quand la station la moins chère fait économiser. */
  saved: number
  extraKm: number
}

export function computeSavings(nearest: StationView, cheapest: StationView, litres: number): Savings | null {
  if (!nearest.price || !cheapest.price || nearest.distanceKm === null || cheapest.distanceKm === null) return null
  const cents = (v: StationView) => Math.round(v.price!.value * litres * 100) / 100
  const nearestTotal = cents(nearest)
  const cheapestTotal = cents(cheapest)
  return {
    nearestTotal,
    cheapestTotal,
    saved: Math.round((nearestTotal - cheapestTotal) * 100) / 100,
    extraKm: Math.max(0, cheapest.distanceKm - nearest.distanceKm),
  }
}
