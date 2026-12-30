import { useEffect, useState } from 'react'
import { formatDistance } from '../lib/format'
import { formatUpdate } from '../lib/time'
import type { SortKey, StationView } from '../lib/types'
import { Price, RouteIcon } from './ui'

const PAGE = 25

export function StationList({ views, sort, firstRank, onSelect, onRoute }: {
  views: StationView[]
  sort: SortKey
  /** Rang de la première ligne, à la suite des stations mises en avant. */
  firstRank: number
  onSelect: (id: number) => void
  onRoute: (s: StationView) => void
}) {
  const [shown, setShown] = useState(PAGE)
  useEffect(() => setShown(PAGE), [views])

  return (
    <>
      <ol className="divide-y divide-line overflow-hidden rounded-xl bg-white">
        {views.slice(0, shown).map((v, i) => (
          <li key={v.id} className="relative p-4 hover:bg-mint/50">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-sign text-lg leading-tight font-bold">
                  <button type="button" onClick={() => onSelect(v.id)} className="text-left after:absolute after:inset-0">
                    {sort === 'price' && v.level && <span className="mr-1.5 text-slate">{i + firstRank}.</span>}{v.name}
                  </button>
                </h3>
                <p className="text-[15px] leading-snug text-slate">{v.address}, {v.postcode} {v.city}</p>
              </div>
              <div className="shrink-0 text-right">
                {v.price ? <Price value={v.price.value} className={`text-[28px] ${v.level === 'low' ? 'text-leaf-ink' : v.level === 'high' ? 'text-brick' : 'text-ink'}`} />
                  : <span className="text-[15px] font-semibold text-slate">{v.shortage ? 'En rupture' : 'Prix indisponible'}</span>}
              </div>
            </div>
            <div className="mt-1.5 flex items-end justify-between gap-3">
              <p className="text-sm leading-snug text-slate">
                {v.distanceKm !== null && <strong className="text-base font-semibold text-ink">{formatDistance(v.distanceKm)}</strong>}
                {v.level === 'low' && <span className="ml-2 rounded bg-mint px-1.5 py-0.5 font-semibold text-leaf-ink">Prix bas</span>}
                {v.outdated && <span className="ml-2 rounded bg-amber-wash px-1.5 py-0.5 font-semibold text-amber-ink">Prix ancien</span>}
                {v.motorway && <span className="ml-2 rounded bg-mist px-1.5 py-0.5 font-semibold text-ink">Autoroute</span>}
                {v.price && <span className="mt-0.5 block">Relevé {formatUpdate(v.price.updatedAt)}</span>}
              </p>
              <button type="button" onClick={() => onRoute(v)} aria-label={`Itinéraire vers ${v.name}, ${v.address}`}
                className="relative flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-white px-3 font-semibold text-forest hover:border-forest">
                <RouteIcon width={20} height={20} />Itinéraire
              </button>
            </div>
          </li>
        ))}
      </ol>
      {views.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + PAGE)} className="min-h-12 w-full rounded-xl bg-white font-semibold text-forest hover:bg-mint">
          Afficher {Math.min(PAGE, views.length - shown)} stations de plus
        </button>
      )}
    </>
  )
}
