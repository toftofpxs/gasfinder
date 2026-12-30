import type { LatLon } from './types'

const RAD = Math.PI / 180
const EARTH_DIAMETER_KM = 12742

/** Distance orthodromique (à vol d'oiseau), formule de haversine. */
export function distanceKm(a: LatLon, b: LatLon): number {
  const h =
    Math.sin(((b.lat - a.lat) * RAD) / 2) ** 2 +
    Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(((b.lon - a.lon) * RAD) / 2) ** 2
  return EARTH_DIAMETER_KM * Math.asin(Math.sqrt(h))
}
