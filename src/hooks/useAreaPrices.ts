import { useEffect, useMemo, useState } from 'react'
import { bestByCity, buildViews, type NameLookup } from '../lib/ranking'
import type { FuelId, LatLon, Station, StationView } from '../lib/types'
import { findCommune, type Commune } from '../services/geocoding'
import { loadCheapestIn, loadStations } from '../services/stations'

/** Assez large pour couvrir la commune et ses voisines, quel que soit le rayon choisi. */
const CITY_RADIUS_KM = 15

export interface AreaPrice {
  scope: 'Votre ville' | 'Ville voisine' | 'Département' | 'Région'
  area: string
  station: StationView | null
  status: 'loading' | 'ready' | 'error'
}

type Loaded<T> = { key: string; value: T | null; failed: boolean }

/** Charge une valeur pour une clé ; un résultat d'une clé précédente n'est jamais montré. */
function useLoaded<T>(key: string | null, load: (signal: AbortSignal) => Promise<T>) {
  const [state, setState] = useState<Loaded<T> | null>(null)
  useEffect(() => {
    if (!key) return
    const controller = new AbortController()
    const settle = (value: T | null, failed: boolean) => {
      if (!controller.signal.aborted) setState({ key, value, failed })
    }
    load(controller.signal).then((v) => settle(v, false), () => settle(null, true))
    return () => controller.abort()
    // `load` ne dépend que de ce que la clé décrit déjà.
  }, [key])
  const current = state?.key === key ? state : null
  return {
    value: current?.value ?? null,
    status: !current ? ('loading' as const) : current.failed ? ('error' as const) : ('ready' as const),
  }
}

export function useAreaPrices(origin: LatLon | null, fuel: FuelId, names: NameLookup): AreaPrice[] {
  const place = origin && `${origin.lat},${origin.lon}`
  const commune = useLoaded<Commune | null>(place, (signal) => findCommune(origin!, signal))
  const around = useLoaded<Station[]>(place, async (signal) => {
    const { batch } = await loadStations(origin!, CITY_RADIUS_KM, { signal })
    return batch.stations
  })

  const here = commune.value
  const department = useLoaded(here && `${place} ${here.department.code} ${fuel}`, (signal) =>
    loadCheapestIn({ field: 'code_departement', code: here!.department.code }, fuel, origin!, signal))
  const region = useLoaded(here && `${place} ${here.region.code} ${fuel}`, (signal) =>
    loadCheapestIn({ field: 'code_region', code: here!.region.code }, fuel, origin!, signal))

  return useMemo(() => {
    if (!here || !origin) return []
    const view = (s: Station | null) => (s ? buildViews([s], fuel, origin, names)[0]! : null)
    const cities = bestByCity(buildViews(around.value ?? [], fuel, origin, names), here.name)
    const rows: AreaPrice[] = [
      { scope: 'Votre ville', area: here.name, station: cities.own, status: around.status },
      { scope: 'Département', area: here.department.name, station: view(department.value), status: department.status },
      { scope: 'Région', area: here.region.name, station: view(region.value), status: region.status },
    ]
    if (cities.neighbour) rows.splice(1, 0, { scope: 'Ville voisine', area: cities.neighbour.city, station: cities.neighbour, status: 'ready' })
    return rows
  }, [here, origin, fuel, names, around.value, around.status, department.value, department.status, region.value, region.status])
}
