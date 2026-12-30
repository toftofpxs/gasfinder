import L from 'leaflet'
import { useEffect, useRef } from 'react'
import { formatPrice } from '../lib/format'
import { distanceKm } from '../lib/geo'
import type { LatLon, StationView } from '../lib/types'
import { LocateIcon } from './ui'

export interface MapArea {
  center: LatLon
  radiusKm: number
}

/** Rectangle réellement visible, tiroir mobile exclu ; `radiusKm` va jusqu'aux coins. */
export interface VisibleArea extends MapArea {
  southWest: LatLon
  northEast: LatLon
}

export const isInside = (a: VisibleArea, p: LatLon) =>
  p.lat >= a.southWest.lat && p.lat <= a.northEast.lat && p.lon >= a.southWest.lon && p.lon <= a.northEast.lon

interface Props {
  views: StationView[]
  origin: LatLon | null
  /** Zone à cadrer ; la carte se recadre quand l'objet change. */
  frame: MapArea | null
  highlightedIds: number[]
  selected: StationView | null
  /** Hauteur, en pixels, masquée en bas par le tiroir mobile. */
  bottomInset: number
  onSelect: (id: number) => void
  onUserMove: (visible: VisibleArea) => void
  onRecenter: () => void
}

const FRANCE: L.LatLngBoundsLiteral = [[41.3, -5.2], [51.1, 9.6]]
const TAG = { width: 58, height: 34 }

export function StationMap(props: Props) {
  const { views, origin, frame, highlightedIds, selected, bottomInset, onRecenter } = props
  const host = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map>(null)
  const markers = useRef<L.LayerGroup>(null)
  const latest = useRef(props)
  latest.current = props
  /** Les déplacements déclenchés par le code ne doivent pas proposer « Rechercher ici ». */
  const programmatic = useRef(false)

  const move = (action: (m: L.Map) => void) => {
    if (!map.current) return
    programmatic.current = true
    action(map.current)
  }

  const draw = useRef(() => {
    const m = map.current
    const layer = markers.current
    if (!m || !layer) return
    const { views, highlightedIds, selected } = latest.current
    layer.clearLayers()
    const bounds = m.getBounds().pad(0.15)
    const priority = (v: StationView) => (v.id === selected?.id ? 0 : highlightedIds.includes(v.id) ? 1 : v.level === 'low' ? 2 : 3)
    const shown = selected && !views.some((v) => v.id === selected.id) ? [...views, selected] : views
    const visible = shown
      .filter((v) => bounds.contains([v.lat, v.lon]))
      .sort((a, b) => priority(a) - priority(b) || (a.price?.value ?? 9) - (b.price?.value ?? 9))

    // Étiquette de prix là où elle tient sans en recouvrir une autre, simple point sinon.
    const placed: L.Point[] = []
    for (const v of visible) {
      const at = m.latLngToContainerPoint([v.lat, v.lon])
      const p = priority(v)
      const fits = placed.every((o) => Math.abs(o.x - at.x) > TAG.width || Math.abs(o.y - at.y) > TAG.height)
      const tagged = p === 0 || (fits && v.price !== null)
      if (tagged) placed.push(at)
      const classes = ['pin', `pin-${v.level ?? 'none'}`, p === 1 && 'pin-top', p === 0 && 'pin-selected'].filter(Boolean).join(' ')
      const label = v.price ? formatPrice(v.price.value) : null
      const html = tagged
        ? `<span class="pin-tag price">${label ? `${label.slice(0, -1)}<sup>${label.slice(-1)}</sup>` : '–'}</span>`
        : '<span class="pin-dot"></span>'
      const marker = L.marker([v.lat, v.lon], {
        icon: L.divIcon({ className: classes, html, iconSize: [0, 0] }),
        title: `${v.name}, ${v.city}`,
        keyboard: tagged,
        zIndexOffset: tagged ? (4 - p) * 1000 : 0,
      })
      marker.on('click', () => latest.current.onSelect(v.id)).addTo(layer)
      marker.getElement()?.setAttribute('aria-label', `${v.name}, ${v.city}, ${label ? `${label} euros par litre` : 'prix indisponible'}`)
    }
  })

  useEffect(() => {
    const m = L.map(host.current!, { zoomControl: false, attributionControl: false, minZoom: 5, maxZoom: 18, inertiaMaxSpeed: 1500 })
    m.fitBounds(FRANCE)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    }).addTo(m)
    // En bas, l'attribution serait cachée par le tiroir sur téléphone.
    const wide = window.matchMedia('(min-width: 900px)').matches
    L.control.attribution({ position: wide ? 'bottomright' : 'topleft', prefix: false }).addTo(m)
    markers.current = L.layerGroup().addTo(m)
    map.current = m

    m.on('moveend', () => {
      draw.current()
      if (programmatic.current) {
        programmatic.current = false
        return
      }
      const { bottomInset, onUserMove } = latest.current
      const size = m.getSize()
      const height = Math.max(80, size.y - bottomInset)
      const at = (x: number, y: number) => {
        const { lat, lng } = m.containerPointToLatLng([x, y])
        return { lat, lon: lng }
      }
      const center = at(size.x / 2, height / 2)
      const northEast = at(size.x, 0)
      const southWest = at(0, height)
      onUserMove({ center, southWest, northEast, radiusKm: Math.max(distanceKm(center, northEast), distanceKm(center, southWest)) })
    })
    m.on('dragstart', () => (programmatic.current = false))
    const observer = new ResizeObserver(() => {
      programmatic.current = true
      m.invalidateSize({ pan: false })
      programmatic.current = false
      draw.current()
    })
    observer.observe(host.current!)
    return () => {
      observer.disconnect()
      m.remove()
      map.current = null
    }
  }, [])

  useEffect(() => draw.current(), [views, highlightedIds, selected])

  useEffect(() => {
    if (!frame) return
    const { lat, lon } = frame.center
    const dLat = frame.radiusKm / 111.2
    const dLon = dLat / Math.cos((lat * Math.PI) / 180)
    move((m) =>
      m.fitBounds([[lat - dLat, lon - dLon], [lat + dLat, lon + dLon]], {
        paddingBottomRight: [0, latest.current.bottomInset],
        animate: false,
      }),
    )
    // fitBounds n'émet rien si la vue est déjà la bonne.
    programmatic.current = false
  }, [frame])

  useEffect(() => {
    if (!selected) return
    move((m) =>
      m.panInside([selected.lat, selected.lon], { paddingTopLeft: [60, 80], paddingBottomRight: [110, bottomInset + 40], animate: false }),
    )
    programmatic.current = false
  }, [selected?.id, bottomInset])

  useEffect(() => {
    if (!origin || !map.current) return
    const me = L.marker([origin.lat, origin.lon], {
      icon: L.divIcon({ className: 'me', html: '<i></i>', iconSize: [0, 0] }),
      interactive: false,
      keyboard: false,
      zIndexOffset: 900,
    }).addTo(map.current)
    return () => void me.remove()
  }, [origin])

  const button = 'grid size-11 place-items-center bg-white text-2xl font-medium text-forest hover:bg-mint'
  return (
    <div className="absolute inset-0 isolate">
      <div ref={host} role="region" aria-label="Carte des stations-service" className="absolute inset-0 z-0" />
      <div className="absolute top-3 right-3 z-10 grid gap-2">
        <button type="button" onClick={onRecenter} aria-label="Recentrer la carte sur ma position" className={`${button} rounded-lg shadow-md`}><LocateIcon /></button>
        <div className="overflow-hidden rounded-lg shadow-md">
          <button type="button" onClick={() => map.current?.zoomIn()} aria-label="Zoom avant" className={`${button} border-b border-line`}>+</button>
          <button type="button" onClick={() => map.current?.zoomOut()} aria-label="Zoom arrière" className={button}>−</button>
        </div>
      </div>
      <ul aria-label="Légende" className="absolute bottom-3 left-3 z-10 hidden gap-4 rounded-lg bg-white/95 px-3 py-2 text-sm shadow-md min-[900px]:flex">
        {[['bg-leaf-ink', 'Prix bas'], ['bg-ink', 'Dans la moyenne'], ['bg-brick', 'Prix élevé']].map(([color, label]) => (
          <li key={label} className="flex items-center gap-1.5"><span className={`size-3 rounded-full ${color}`} />{label}</li>
        ))}
      </ul>
    </div>
  )
}
