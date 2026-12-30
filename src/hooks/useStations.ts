import { useCallback, useEffect, useRef, useState } from 'react'
import type { LatLon, Station } from '../lib/types'
import { FetchError } from '../services/http'
import { loadStations } from '../services/stations'

interface State {
  status: 'idle' | 'loading' | 'ready' | 'error'
  stations: Station[]
  fetchedAt: number | null
  failure: FetchError['kind'] | null
}

export function useStations(center: LatLon | null, radiusKm: number) {
  const [state, setState] = useState<State>({ status: 'idle', stations: [], fetchedAt: null, failure: null })
  const running = useRef<AbortController>(null)
  const lat = center?.lat
  const lon = center?.lon

  const load = useCallback(
    async (force: boolean) => {
      if (lat === undefined || lon === undefined) return
      running.current?.abort()
      const controller = new AbortController()
      running.current = controller
      setState((s) => ({ ...s, status: 'loading', failure: null }))
      try {
        const { batch, failure } = await loadStations({ lat, lon }, radiusKm, { signal: controller.signal, force })
        if (controller.signal.aborted) return
        setState({ status: 'ready', stations: batch.stations, fetchedAt: batch.fetchedAt, failure: failure?.kind ?? null })
      } catch (err) {
        if (controller.signal.aborted) return
        setState({ status: 'error', stations: [], fetchedAt: null, failure: err instanceof FetchError ? err.kind : 'source' })
      }
    },
    [lat, lon, radiusKm],
  )

  useEffect(() => {
    void load(false)
    return () => running.current?.abort()
  }, [load])

  return { ...state, refresh: useCallback(() => void load(true), [load]) }
}
