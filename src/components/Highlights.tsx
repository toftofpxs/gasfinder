import { formatDistance, formatEuros } from '../lib/format'
import { fuelLabel } from '../lib/fuels'
import { computeSavings } from '../lib/ranking'
import type { FuelId, StationView } from '../lib/types'
import { formatUpdate } from '../lib/time'
import { Price, RouteIcon } from './ui'

interface GroupProps {
  title: string
  stations: StationView[]
  empty: string
  accent?: boolean
  /** Précision affichée sur la première station. */
  note?: string | null
  onSelect: (id: number) => void
  onRoute: (s: StationView) => void
}

/** Un panneau du totem : la première station en grand, les suivantes en lignes compactes. */
function TotemGroup({ title, stations, empty, accent, note, onSelect, onRoute }: GroupProps) {
  return (
    <section aria-label={title} className="p-3 min-[900px]:p-4">
      <h2 className={`text-[15px] font-semibold ${accent ? 'text-leaf' : 'text-white/80'}`}>{title}</h2>
      {stations.length === 0 && <p className="mt-1">{empty}</p>}
      <ul className="divide-y divide-white/15">
        {stations.map((s, i) => {
          const first = i === 0
          return (
            <li key={s.id} className={first ? 'pb-2.5' : 'py-2.5 last:pb-0'}>
              <button type="button" onClick={() => onSelect(s.id)} className="flex w-full items-start justify-between gap-3 text-left">
                <span className="min-w-0">
                  <span className={`block truncate font-sign leading-tight font-bold ${first ? 'text-[22px]' : 'text-lg'}`}>{s.name}</span>
                  <span className={`block truncate text-[15px] leading-snug text-white/85 ${first ? 'min-[900px]:whitespace-normal' : ''}`}>{s.address}, {s.city}</span>
                </span>
                {s.price ? <Price value={s.price.value} className={`pt-1 ${first ? 'text-[40px]' : 'text-[26px]'} ${accent ? 'text-leaf' : 'text-white'}`} /> : <span className="pt-1 text-right text-[15px] font-semibold">Prix indisponible</span>}
              </button>
              <div className="mt-1 flex items-end justify-between gap-3">
                <p className="min-w-0 text-sm leading-snug text-white/85">
                  {s.distanceKm !== null && <strong className="text-base font-semibold text-white">{formatDistance(s.distanceKm)}</strong>}
                  {first && note && <span className="font-semibold text-leaf"> · {note}</span>}
                  {s.price && <span className="block">Relevé {formatUpdate(s.price.updatedAt)}</span>}
                  {s.doubtfulPosition && <span className="block text-[#ffd98a]">Position à vérifier</span>}
                </p>
                <button type="button" onClick={() => onRoute(s)} aria-label={`Itinéraire vers ${s.name}, ${s.address}`}
                  className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3.5 font-semibold ${!first ? 'border border-white/40 text-white hover:bg-white hover:text-forest' : accent ? 'bg-leaf text-forest-deep hover:bg-white' : 'bg-white text-forest hover:bg-mint'}`}>
                  <RouteIcon width={20} height={20} />Itinéraire
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

interface Props {
  fuel: FuelId
  zone: boolean
  /** Les stations sans prix sont masquées : « la plus proche » vaut alors pour ce carburant. */
  pricedOnly: boolean
  /** Trois stations au plus, dans l'ordre du classement. */
  cheapestThree: StationView[]
  nearestThree: StationView[]
  /** Station la plus proche ayant un prix récent : base de comparaison honnête. */
  reference: StationView | null
  litres: number
  onLitres: (n: number) => void
  onSelect: (id: number) => void
  onRoute: (s: StationView) => void
}

export function Highlights({ fuel, zone, pricedOnly, cheapestThree, nearestThree, reference, litres, onLitres, onSelect, onRoute }: Props) {
  const cheapest = cheapestThree[0] ?? null
  const nearest = nearestThree[0] ?? null
  const savings = reference && cheapest ? computeSavings(reference, cheapest, litres) : null
  const same = nearest !== null && nearest.id === cheapest?.id
  const scope = zone ? ' de la zone' : ''
  const note = savings && savings.saved > 0 ? `−${formatEuros(savings.saved)} sur ${litres} L` : same ? 'c’est aussi la plus proche' : null

  return (
    <>
      <div className="divide-y divide-white/15 rounded-xl bg-forest text-white max-[899px]:-order-1">
        <TotemGroup accent title={`Les moins chères${scope} en ${fuelLabel(fuel)}`} stations={cheapestThree} empty="Aucun prix récent pour ce carburant dans ce rayon." note={note} onSelect={onSelect} onRoute={onRoute} />
        {nearestThree.length > 0 && <TotemGroup title={`Les plus proches${scope}${pricedOnly ? ` en ${fuelLabel(fuel)}` : ''}`} stations={nearestThree} empty="" onSelect={onSelect} onRoute={onRoute} />}
      </div>

      {savings && reference && cheapest && (
        <section aria-labelledby="savings-title" className="rounded-xl bg-white p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 id="savings-title" className="font-semibold">Votre plein</h2>
            <output htmlFor="litres" className="font-sign text-xl font-bold">{litres} L</output>
          </div>
          <input id="litres" type="range" min={5} max={100} step={5} value={litres} aria-label="Volume du plein en litres" onChange={(e) => onLitres(Number(e.target.value))} className="h-11 w-full accent-leaf-ink" />
          {reference.id === cheapest.id ? (
            <p className="leading-snug">{formatEuros(savings.nearestTotal)} chez {cheapest.name}. La station la plus proche est déjà la moins chère.</p>
          ) : (
            <>
              <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
                <dt className="truncate">{reference.name}, la plus proche</dt><dd className="text-right font-semibold tabular-nums">{formatEuros(savings.nearestTotal)}</dd>
                <dt className="truncate">{cheapest.name}, la moins chère</dt><dd className="text-right font-semibold tabular-nums">{formatEuros(savings.cheapestTotal)}</dd>
              </dl>
              <p className="mt-3 border-t border-line pt-3 leading-snug">
                {savings.saved > 0 ? (
                  <><strong className="font-semibold text-leaf-ink">{formatEuros(savings.saved)} d’économie</strong>, pour {formatDistance(savings.extraKm)} de plus à l’aller, à vol d’oiseau.</>
                ) : 'Même prix dans les deux stations.'}
              </p>
            </>
          )}
        </section>
      )}
    </>
  )
}
