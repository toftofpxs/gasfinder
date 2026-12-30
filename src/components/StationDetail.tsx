import { useEffect, useRef } from 'react'
import { formatDistance } from '../lib/format'
import { FUELS } from '../lib/fuels'
import { formatUpdate } from '../lib/time'
import type { FuelId, StationView } from '../lib/types'
import { DoubtfulPosition } from './Dialogs'
import { BackIcon, Price, RouteIcon } from './ui'

export function StationDetail({ station: s, fuel, onBack, onRoute }: {
  station: StationView
  fuel: FuelId
  onBack: () => void
  onRoute: (s: StationView) => void
}) {
  const back = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    back.current?.focus({ preventScroll: true })
  }, [s.id])
  const hasHours = s.openingDays.some((d) => d.hours)

  return (
    <article aria-label={s.name} className="p-4">
      <button ref={back} type="button" onClick={onBack} className="-ml-2 flex min-h-11 items-center gap-1.5 rounded-lg px-2 font-semibold text-forest hover:bg-mint"><BackIcon />Toutes les stations</button>
      <h2 className="mt-1 font-sign text-[28px] leading-tight font-bold">{s.name}</h2>
      <p className="leading-snug">{s.address}<br />{s.postcode} {s.city}</p>
      <p className="mt-1 text-[15px] text-slate">
        {[s.distanceKm !== null && `${formatDistance(s.distanceKm)} à vol d’oiseau`, s.motorway && 'sur autoroute', s.automate24 && 'automate 24 h/24'].filter(Boolean).join(' · ')}
      </p>
      {s.unnamed && <p className="mt-1 text-[15px] text-slate">Enseigne non renseignée.</p>}
      {s.doubtfulPosition && <DoubtfulPosition />}
      <button type="button" onClick={() => onRoute(s)} className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-forest text-lg font-semibold text-white hover:bg-forest-deep"><RouteIcon />Itinéraire</button>

      <h3 className="mt-6 font-semibold">Prix au litre</h3>
      <ul className="mt-2 divide-y divide-line rounded-xl bg-white">
        {FUELS.map((f) => {
          const p = s.prices[f.id]
          return (
            <li key={f.id} className={`flex min-h-14 items-center justify-between gap-3 px-4 py-2 ${f.id === fuel ? 'bg-mint first:rounded-t-xl last:rounded-b-xl' : ''}`}>
              <div className="leading-tight">
                <span className="font-semibold">{f.label}</span>
                {p && <span className="block text-sm text-slate">Relevé {formatUpdate(p.updatedAt)}</span>}
              </div>
              {p ? <Price value={p.value} unit className="text-2xl" /> : <span className="text-[15px] text-slate">{s.shortages.includes(f.id) ? 'Rupture signalée' : 'Prix indisponible'}</span>}
            </li>
          )
        })}
      </ul>

      <h3 className="mt-6 font-semibold">Horaires</h3>
      {hasHours ? (
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-[15px]">
          {s.openingDays.map((d) => (
            <div key={d.day} className="contents"><dt>{d.day}</dt><dd className={d.hours ? '' : 'text-slate'}>{d.hours === '00 h 00 – 23 h 59' ? '24 h/24' : (d.hours ?? 'Non renseigné')}</dd></div>
          ))}
        </dl>
      ) : <p className="mt-1 text-[15px] text-slate">Horaires non renseignés par la station{s.automate24 ? ', automate accessible 24 h/24' : ''}.</p>}

      <h3 className="mt-6 font-semibold">Services</h3>
      {s.services.length ? (
        <ul className="mt-2 list-disc pl-5 text-[15px] leading-relaxed">{s.services.map((x) => <li key={x}>{x}</li>)}</ul>
      ) : <p className="mt-1 text-[15px] text-slate">Aucun service renseigné.</p>}
    </article>
  )
}
