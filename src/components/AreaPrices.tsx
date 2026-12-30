import type { AreaPrice } from '../hooks/useAreaPrices'
import { fuelLabel } from '../lib/fuels'
import { formatDistance } from '../lib/format'
import { formatUpdate } from '../lib/time'
import type { FuelId, StationView } from '../lib/types'
import { Price, RouteIcon } from './ui'

const EMPTY = { loading: 'Recherche…', error: 'Le service ne répond pas', ready: 'Aucun prix récent' }

export function AreaPrices({ rows, fuel, onSelect, onRoute }: {
  rows: AreaPrice[]
  fuel: FuelId
  onSelect: (s: StationView) => void
  onRoute: (s: StationView) => void
}) {
  if (!rows.length) return null
  return (
    <section aria-labelledby="areas-title" className="rounded-xl bg-white px-4 pt-3 pb-1">
      <h2 id="areas-title" className="font-semibold">Le moins cher par secteur en {fuelLabel(fuel)}</h2>
      <ul className="divide-y divide-line">
        {rows.map(({ scope, area, station: s, status }) => (
          <li key={scope} aria-label={`${scope} : ${area}`} className="flex items-center gap-2.5 py-2.5">
            <button type="button" disabled={!s} onClick={() => s && onSelect(s)} className="flex min-w-0 flex-1 items-center justify-between gap-2.5 text-left">
              <span className="min-w-0">
                <span className="block text-sm leading-snug text-slate">{scope}</span>
                <span className="block font-sign text-lg leading-tight font-bold">{area}</span>
                <span className="block truncate text-sm leading-snug text-slate">
                  {s ? <>{s.name}{s.distanceKm !== null && ` · ${formatDistance(s.distanceKm)}`}{(scope === 'Département' || scope === 'Région') && ` · ${s.city}`}</> : EMPTY[status]}
                </span>
                {s?.price && <span className="block truncate text-sm leading-snug text-slate">Relevé {formatUpdate(s.price.updatedAt)}</span>}
              </span>
              {s?.price && <Price value={s.price.value} className="text-[28px] text-leaf-ink" />}
            </button>
            {s && (
              <button type="button" onClick={() => onRoute(s)} title="Itinéraire" aria-label={`Itinéraire vers ${s.name}, ${s.address}, ${s.city}`}
                className="grid size-11 shrink-0 place-items-center rounded-lg border border-line text-forest hover:border-forest">
                <RouteIcon />
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
