import { formatDistance } from '../lib/format'
import { formatUpdate } from '../lib/time'
import type { StationView } from '../lib/types'
import { Price, RouteIcon } from './ui'

/** Le totem : trois stations au plus, lisibles d'un coup d'œil. Le reste est dans la liste. */
export function TopStations({ title, stations, onSelect, onRoute }: {
  title: string
  stations: StationView[]
  onSelect: (id: number) => void
  onRoute: (s: StationView) => void
}) {
  return (
    <section aria-label={title} className="rounded-xl bg-forest px-3 text-white min-[900px]:px-4">
      <h2 className="sr-only">{title}</h2>
      <ol className="divide-y divide-white/15">
        {stations.map((s, i) => (
          <li key={s.id} className="flex items-center gap-2.5 py-2.5 min-[900px]:py-3.5">
            <button type="button" onClick={() => onSelect(s.id)} className="flex min-w-0 flex-1 items-center justify-between gap-2.5 text-left">
              <span className="min-w-0">
                <span className="block truncate font-sign text-xl leading-tight font-bold">{s.name}</span>
                <span className="block truncate text-[15px] leading-snug text-white/85">
                  {s.distanceKm !== null && <strong className="font-semibold text-white">{formatDistance(s.distanceKm)} · </strong>}
                  {s.address}, {s.city}
                </span>
                {s.price && <span className="block truncate text-sm leading-snug text-white/75">Relevé {formatUpdate(s.price.updatedAt)}</span>}
                {s.doubtfulPosition && <span className="block text-sm text-[#ffd98a]">Position à vérifier</span>}
              </span>
              {s.price
                ? <Price value={s.price.value} className={`text-[34px] ${i === 0 ? 'text-leaf' : 'text-white'}`} />
                : <span className="shrink-0 text-right text-[15px] leading-tight font-semibold">Prix<br />indisponible</span>}
            </button>
            <button type="button" onClick={() => onRoute(s)} title="Itinéraire" aria-label={`Itinéraire vers ${s.name}, ${s.address}`}
              className={`grid size-12 shrink-0 place-items-center rounded-lg ${i === 0 ? 'bg-leaf text-forest-deep hover:bg-white' : 'bg-white text-forest hover:bg-mint'}`}>
              <RouteIcon width={26} height={26} />
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}
