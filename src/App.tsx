import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AboutDialog, RouteDialog } from './components/Dialogs'
import { Highlights } from './components/Highlights'
import { Panel, snapHeight, type Snap } from './components/Panel'
import { PlaceSearch } from './components/PlaceSearch'
import { StationDetail } from './components/StationDetail'
import { StationList } from './components/StationList'
import { StationMap, isInside, type VisibleArea } from './components/StationMap'
import { InfoIcon, LocateIcon, LogoMark, Notice, RefreshIcon, Segmented } from './components/ui'
import { useGeolocation } from './hooks/useGeolocation'
import { useStations } from './hooks/useStations'
import { FUELS, RADII, fuelLabel } from './lib/fuels'
import { distanceKm } from './lib/geo'
import { buildViews, findCheapest, findNearest, isRankable, sortViews, type NameLookup } from './lib/ranking'
import type { FuelId, Place, SortKey, StationView } from './lib/types'
import { describePosition } from './services/geocoding'
import { loadNames } from './services/names'

interface Origin extends Place {
  gps: boolean
  accuracyM?: number
}

const MAX_ZONE_KM = 60
const noNames: NameLookup = () => ({ name: null, doubtful: false })

function usePreference<T extends string | number>(key: string, initial: T, valid: (v: unknown) => boolean) {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(`gasfinder.${key}`) ?? 'null')
      return valid(stored) ? (stored as T) : initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(`gasfinder.${key}`, JSON.stringify(value))
    } catch {
      /* Préférence non mémorisée : sans conséquence. */
    }
  }, [key, value])
  return [value, setValue] as const
}

export function App() {
  const { geo, locate } = useGeolocation()
  const [followGps, setFollowGps] = useState(true)
  const [origin, setOrigin] = useState<Origin | null>(null)
  const [zone, setZone] = useState<VisibleArea | null>(null)
  const [visibleArea, setVisibleArea] = useState<VisibleArea | null>(null)
  const [recenterKey, setRecenterKey] = useState(0)

  const [fuel, setFuel] = usePreference<FuelId>('fuel', 'e10', (v) => FUELS.some((f) => f.id === v))
  const [litres, setLitres] = usePreference<number>('litres', 50, (v) => typeof v === 'number' && v >= 5 && v <= 100)
  const [radius, setRadius] = useState<number>(10)
  const [sort, setSort] = useState<SortKey>('price')
  const [pricedOnly, setPricedOnly] = useState(true)

  const [names, setNames] = useState<NameLookup>(() => noNames)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [routeTo, setRouteTo] = useState<StationView | null>(null)
  const [about, setAbout] = useState(false)
  const [snap, setSnap] = useState<Snap>('half')

  useEffect(() => {
    loadNames().then((lookup) => setNames(() => lookup), () => {})
  }, [])

  // La position GPS devient la référence, sauf si l'utilisateur a choisi un lieu entre-temps.
  useEffect(() => {
    if (geo.status !== 'found' || !followGps) return
    const controller = new AbortController()
    setOrigin({ ...geo.position, label: 'Votre position', gps: true, accuracyM: geo.accuracyM })
    setZone(null)
    setVisibleArea(null)
    void describePosition(geo.position, controller.signal).then((city) => {
      if (city && !controller.signal.aborted) setOrigin((o) => (o?.gps ? { ...o, label: city } : o))
    })
    return () => controller.abort()
  }, [geo, followGps])

  const lat = zone?.center.lat ?? origin?.lat
  const lon = zone?.center.lon ?? origin?.lon
  const center = useMemo(() => (lat === undefined || lon === undefined ? null : { lat, lon }), [lat, lon])
  const activeRadius = zone?.radiusKm ?? radius
  const { status, stations, fetchedAt, failure, refresh } = useStations(center, activeRadius)

  const originLat = origin?.lat
  const originLon = origin?.lon
  const originPoint = useMemo(
    () => (originLat === undefined || originLon === undefined ? null : { lat: originLat, lon: originLon }),
    [originLat, originLon],
  )

  const inRange = useMemo(
    () => (center ? buildViews(stations.filter((s) => (zone ? isInside(zone, s) : distanceKm(center, s) <= activeRadius)), fuel, originPoint, names) : []),
    [stations, center, zone, activeRadius, fuel, originPoint, names],
  )
  const views = useMemo(
    () => sortViews(pricedOnly ? inRange.filter((v) => v.price) : inRange, originPoint ? sort : 'price'),
    [inRange, pricedOnly, sort, originPoint],
  )
  const nearest = useMemo(() => findNearest(views), [views])
  const cheapest = useMemo(() => findCheapest(views), [views])
  const cheapestThree = useMemo(() => sortViews(views.filter(isRankable), 'price').slice(0, 3), [views])
  const nearestThree = useMemo(() => (originPoint ? sortViews(views, 'distance').slice(0, 3) : []), [views, originPoint])
  const reference = useMemo(() => findNearest(views.filter(isRankable)), [views])
  const highlightedIds = useMemo(() => [nearest?.id, cheapest?.id].filter((id) => id !== undefined), [nearest, cheapest])
  const selected = inRange.find((v) => v.id === selectedId) ?? null

  const frame = useMemo(
    () => (originPoint && !zone ? { center: originPoint, radiusKm: radius } : null),
    [originPoint, zone, radius, recenterKey],
  )

  const goToGps = useCallback(() => {
    setFollowGps(true)
    setSelectedId(null)
    locate()
  }, [locate])

  const goToPlace = (place: Place) => {
    setFollowGps(false)
    setOrigin({ ...place, gps: false })
    setZone(null)
    setVisibleArea(null)
    setSelectedId(null)
    setSnap('half')
  }

  const backToOrigin = () => {
    setZone(null)
    setVisibleArea(null)
    setRecenterKey((k) => k + 1)
  }

  const select = useCallback((id: number) => {
    setSelectedId(id)
    setSnap('half')
  }, [])

  const main = useRef<HTMLElement>(null)
  const [size, setSize] = useState({ width: window.innerWidth, height: window.innerHeight })
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => entry && setSize({ width: entry.contentRect.width, height: entry.contentRect.height }))
    observer.observe(main.current!)
    return () => observer.disconnect()
  }, [])
  const mobile = size.width < 900
  // En plein écran le tiroir couvre la carte : on garde le cadrage du cran intermédiaire.
  const inset = mobile ? snapHeight(snap === 'full' ? 'half' : snap, size.height) : 0

  const searchedCenter = zone?.center ?? originPoint
  const moved =
    visibleArea !== null &&
    (!searchedCenter ||
      distanceKm(visibleArea.center, searchedCenter) > Math.max(1, visibleArea.radiusKm * 0.25) ||
      visibleArea.radiusKm > activeRadius * 2.2)
  const tooWide = visibleArea !== null && visibleArea.radiusKm > MAX_ZONE_KM

  const loading = status === 'loading' || (geo.status === 'locating' && followGps && !origin)
  const count = views.length
  const geoFailed = followGps && (geo.status === 'denied' || geo.status === 'unavailable')
  const nextRadius = RADII.find((r) => r > radius)

  return (
    <div className="flex h-dvh flex-col">
      <header className="z-30 shrink-0 bg-forest px-3 pt-[max(0.625rem,env(safe-area-inset-top))] pb-2.5 text-white min-[900px]:flex min-[900px]:items-center min-[900px]:gap-6 min-[900px]:px-5">
        <div className="flex items-center gap-2.5 min-[900px]:contents">
          <h1 className="flex shrink-0 items-center gap-2 font-sign leading-none font-bold">
            <LogoMark />
            <span className="text-[17px] min-[900px]:text-2xl">Gas <br className="min-[900px]:hidden" />Finder <span className="text-leaf">FR</span></span>
          </h1>
          <div className="flex min-w-0 flex-1 gap-2 min-[900px]:max-w-md">
            <PlaceSearch current={origin?.label ?? ''} onPick={goToPlace} />
            <button type="button" onClick={goToGps} aria-label="Me géolocaliser" title="Me géolocaliser" className={`grid size-12 shrink-0 place-items-center rounded-lg ${origin?.gps ? 'bg-leaf text-forest-deep' : 'bg-forest-deep text-white'} hover:bg-white hover:text-forest`}>
              <LocateIcon className={geo.status === 'locating' ? 'animate-pulse' : ''} />
            </button>
          </div>
        </div>
        <div className="mt-2.5 min-[900px]:mt-0 min-[900px]:ml-auto min-[900px]:w-[460px]">
          <Segmented dark legend="Carburant" options={FUELS.map((f) => ({ value: f.id, label: f.label }))} value={fuel} onChange={setFuel} />
        </div>
      </header>

      <main ref={main} className="relative min-h-0 flex-1 min-[900px]:flex">
        <Panel snap={snap} onSnap={setSnap} available={size.height} overlayKey={selectedId}
          overlay={selected && <StationDetail station={selected} fuel={fuel} onBack={() => setSelectedId(null)} onRoute={setRouteTo} />}>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] min-[900px]:p-4">
            <div className="flex items-center justify-between gap-2 px-1 max-[899px]:-order-1">
              <p aria-live="polite" className="leading-snug">
                {status === 'ready' ? (
                  <><strong className="font-semibold">{count} station{count > 1 ? 's' : ''}</strong> {zone ? 'dans la zone affichée' : `à moins de ${radius}\u00a0km`}</>
                ) : loading ? (origin || zone ? 'Chargement des stations…' : 'Recherche de votre position…') : 'Où cherchez-vous ?'}
                {status === 'ready' && fetchedAt && <span className="block text-sm text-slate">Données chargées à {new Date(fetchedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>}
              </p>
              <div className="flex shrink-0">
                {center && <button type="button" onClick={refresh} disabled={status === 'loading'} aria-label="Actualiser les données" title="Actualiser les données" className="grid size-11 place-items-center rounded-lg text-forest hover:bg-mint disabled:opacity-50"><RefreshIcon className={status === 'loading' ? 'animate-spin' : ''} /></button>}
                <button type="button" onClick={() => setAbout(true)} aria-label="D’où viennent les données ?" title="D’où viennent les données ?" className="grid size-11 place-items-center rounded-lg text-forest hover:bg-mint"><InfoIcon /></button>
              </div>
            </div>

            {geoFailed && (
              <Notice tone="warn" title={geo.status === 'denied' ? 'Géolocalisation refusée' : 'Position introuvable'} action={{ label: 'Réessayer la géolocalisation', onClick: goToGps }}>
                {geo.status === 'denied'
                  ? 'Cherchez une ville, une adresse ou un code postal en haut de l’écran. Pour utiliser votre position, autorisez-la dans les réglages du navigateur pour ce site.'
                  : 'Votre appareil n’a pas pu donner sa position. Cherchez une ville, une adresse ou un code postal en haut de l’écran.'}
              </Notice>
            )}
            {origin?.gps && (origin.accuracyM ?? 0) > 1000 && !zone && (
              <Notice tone="warn" title={`Position approximative, à ${Math.round(origin.accuracyM! / 1000)} km près`}>Les distances peuvent être faussées. Saisissez votre adresse pour plus de précision.</Notice>
            )}
            {status === 'ready' && failure && (
              <Notice tone="warn" title={failure === 'network' ? 'Connexion impossible' : 'Le service officiel ne répond pas'} action={{ label: 'Réessayer', onClick: refresh }}>
                Voici le dernier relevé enregistré, chargé le {new Date(fetchedAt!).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}.
              </Notice>
            )}
            {status === 'error' && (
              <Notice tone="warn" title={failure === 'network' ? 'Connexion impossible' : 'Données indisponibles'} action={{ label: 'Réessayer', onClick: refresh }}>
                {failure === 'network' ? 'Vérifiez votre connexion internet, puis réessayez.' : 'Le service officiel des prix ne répond pas pour le moment. Aucun prix ne peut être affiché.'}
              </Notice>
            )}

            {(center || loading) && status !== 'error' && (
              <>
                {zone && originPoint && <button type="button" onClick={backToOrigin} className="min-h-11 rounded-lg bg-mint font-semibold text-forest hover:bg-line">Revenir autour de {origin!.gps ? 'ma position' : origin!.label}</button>}
                <Segmented legend="Rayon de recherche" options={RADII.map((r) => ({ value: r, label: `${r} km` }))} value={zone ? null : radius}
                  onChange={(r) => { setRadius(r); if (originPoint) backToOrigin() }} />
              </>
            )}

            {loading && inRange.length === 0 ? (
              <div aria-hidden="true" className="grid gap-3">
                <div className="skeleton h-72 rounded-xl" /><div className="skeleton h-28 rounded-xl" /><div className="skeleton h-28 rounded-xl" />
              </div>
            ) : status === 'ready' && count === 0 ? (
              <Notice title={inRange.length ? `Aucun prix de ${fuelLabel(fuel)} ici` : 'Aucune station à proximité'}
                action={!zone && nextRadius ? { label: `Élargir à ${nextRadius} km`, onClick: () => setRadius(nextRadius) } : undefined}>
                {inRange.length
                  ? `${inRange.length} station${inRange.length > 1 ? 's' : ''} dans cette zone, sans prix publié pour ce carburant.`
                  : 'Les données officielles couvrent la France métropolitaine et la Corse.'}
              </Notice>
            ) : count > 0 && (
              <Highlights fuel={fuel} zone={zone !== null} pricedOnly={pricedOnly} cheapestThree={cheapestThree} nearestThree={nearestThree} reference={reference} litres={litres} onLitres={setLitres} onSelect={select} onRoute={setRouteTo} />
            )}

            {inRange.length > 0 && (
              <div className="sticky top-0 z-10 -mx-3 bg-mist px-3 py-2 min-[900px]:-mx-4 min-[900px]:px-4">
                {originPoint && <Segmented legend="Trier par" options={[{ value: 'price', label: 'Moins chères' }, { value: 'distance', label: 'Plus proches' }]} value={sort} onChange={setSort} />}
                <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-3 px-1">
                  <input type="checkbox" checked={pricedOnly} onChange={(e) => setPricedOnly(e.target.checked)} className="size-5 accent-leaf-ink" />
                  Seulement avec un prix en {fuelLabel(fuel)}
                </label>
              </div>
            )}
            {count > 0 && <StationList views={views} sort={originPoint ? sort : 'price'} onSelect={select} onRoute={setRouteTo} />}
          </div>
        </Panel>

        <div className="absolute inset-0 min-[900px]:relative min-[900px]:inset-auto min-[900px]:flex-1">
          <StationMap views={views} origin={originPoint} frame={frame} highlightedIds={highlightedIds} selected={selected} bottomInset={inset}
            onSelect={select} onUserMove={setVisibleArea} onRecenter={originPoint ? backToOrigin : goToGps} />
          {moved && (
            <button type="button" disabled={tooWide || status === 'loading'}
              onClick={() => { setSelectedId(null); setZone(visibleArea); setVisibleArea(null) }}
              className="absolute top-8 left-1/2 z-10 min-h-11 -translate-x-1/2 rounded-full bg-forest px-5 font-semibold whitespace-nowrap text-white shadow-lg hover:bg-forest-deep disabled:bg-white disabled:text-slate min-[900px]:top-4">
              {tooWide ? 'Zoomez pour chercher ici' : 'Chercher dans cette zone'}
            </button>
          )}
        </div>
      </main>

      {routeTo && <RouteDialog station={routeTo} onClose={() => setRouteTo(null)} />}
      {about && <AboutDialog onClose={() => setAbout(false)} />}
    </div>
  )
}
