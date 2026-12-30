import { formatDistance, formatEuros } from '../lib/format'
import { computeSavings } from '../lib/ranking'
import type { StationView } from '../lib/types'

/** Compare la station la plus proche (avec un prix récent) et la moins chère. Replié par défaut. */
export function Savings({ nearest, cheapest, litres, onLitres }: {
  nearest: StationView
  cheapest: StationView
  litres: number
  onLitres: (n: number) => void
}) {
  const savings = computeSavings(nearest, cheapest, litres)
  if (!savings) return null
  return (
    <details className="group rounded-xl bg-white">
      <summary className="flex min-h-12 list-none items-center justify-between gap-3 px-4 [&::-webkit-details-marker]:hidden">
        <span><strong className="font-semibold">Votre plein</strong> de {litres} L</span>
        <span className="flex items-center gap-2 font-semibold text-leaf-ink">
          {savings.saved > 0 && `${formatEuros(savings.saved)} d’économie`}
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="group-open:rotate-180"><path d="m6 9 6 6 6-6" /></svg>
        </span>
      </summary>
      <div className="px-4 pb-4">
        <input id="litres" type="range" min={5} max={100} step={5} value={litres} aria-label="Volume du plein en litres" aria-valuetext={`${litres} litres`} onChange={(e) => onLitres(Number(e.target.value))} className="h-11 w-full accent-leaf-ink" />
        {nearest.id === cheapest.id ? (
          <p className="leading-snug">{formatEuros(savings.nearestTotal)} chez {cheapest.name}. La station la plus proche est déjà la moins chère.</p>
        ) : (
          <>
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
              <dt className="truncate">{nearest.name}, la plus proche</dt><dd className="text-right font-semibold tabular-nums">{formatEuros(savings.nearestTotal)}</dd>
              <dt className="truncate">{cheapest.name}, la moins chère</dt><dd className="text-right font-semibold tabular-nums">{formatEuros(savings.cheapestTotal)}</dd>
            </dl>
            <p className="mt-3 border-t border-line pt-3 leading-snug">
              {savings.saved > 0
                ? `La moins chère est ${formatDistance(savings.extraKm)} plus loin à l’aller, à vol d’oiseau.`
                : 'Même prix dans les deux stations.'}
            </p>
          </>
        )}
      </div>
    </details>
  )
}
