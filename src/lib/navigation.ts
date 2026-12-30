import type { LatLon } from './types'

export const NAV_APPS = [
  {
    id: 'google',
    label: 'Google Maps',
    url: ({ lat, lon }: LatLon) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`,
  },
  {
    id: 'waze',
    label: 'Waze',
    url: ({ lat, lon }: LatLon) => `https://www.waze.com/ul?ll=${lat},${lon}&navigate=yes`,
  },
  {
    id: 'apple',
    label: 'Apple Plans',
    url: ({ lat, lon }: LatLon) => `https://maps.apple.com/?daddr=${lat},${lon}`,
  },
] as const
