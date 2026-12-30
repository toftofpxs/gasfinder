import { useCallback, useEffect, useState } from 'react'
import type { LatLon } from '../lib/types'

export type GeoState =
  | { status: 'locating' }
  | { status: 'found'; position: LatLon; accuracyM: number }
  | { status: 'denied' | 'unavailable' }

export function useGeolocation() {
  const [state, setState] = useState<GeoState>({ status: 'locating' })

  const locate = useCallback(() => {
    if (!('geolocation' in navigator)) return setState({ status: 'unavailable' })
    setState({ status: 'locating' })
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        setState({
          status: 'found',
          position: { lat: coords.latitude, lon: coords.longitude },
          accuracyM: coords.accuracy,
        }),
      (err) => setState({ status: err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable' }),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
    )
  }, [])

  useEffect(locate, [locate])
  return { geo: state, locate }
}
