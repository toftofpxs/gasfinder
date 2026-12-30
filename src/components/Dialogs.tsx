import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { NAV_APPS } from '../lib/navigation'
import type { StationView } from '../lib/types'
import { CloseIcon, RouteIcon } from './ui'

function Modal({ title, onClose, children }: {
  title: string
  onClose: () => void
  /** Reçoit la fermeture animée, pour les actions qui closent la fenêtre. */
  children: ReactNode | ((close: () => void) => ReactNode)
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  const close = useCallback(async () => {
    const dialog = ref.current
    if (!dialog || dialog.dataset.closing !== undefined) return
    dialog.dataset.closing = ''
    // Sans animation (préférence système), la liste est vide et la fermeture immédiate.
    await Promise.allSettled(dialog.getAnimations().map((a) => a.finished))
    dialog.close()
  }, [])

  return (
    <dialog ref={ref} onClose={onClose} aria-label={title}
      onCancel={(e) => { e.preventDefault(); void close() }}
      onClick={(e) => { if (e.target === ref.current) void close() }}
      className="sheet m-auto mb-0 max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white text-ink sm:mb-auto sm:rounded-2xl">
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="flex items-start justify-between gap-3">
          <h2 className="pt-1.5 font-sign text-2xl leading-tight font-bold">{title}</h2>
          <button type="button" onClick={() => void close()} aria-label="Fermer" className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-lg hover:bg-mist"><CloseIcon /></button>
        </div>
        {typeof children === 'function' ? children(() => void close()) : children}
      </div>
    </dialog>
  )
}

/** Temps de voir le choix confirmé. Le lien, lui, s'ouvre immédiatement. */
const CONFIRM_MS = 550

export function RouteDialog({ station, onClose }: { station: StationView; onClose: () => void }) {
  const [chosen, setChosen] = useState<string | null>(null)
  const timer = useRef<number>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  return (
    <Modal title="Ouvrir l’itinéraire" onClose={onClose}>
      {(close) => (
        <>
          <p className="mt-1 leading-snug"><strong className="font-semibold">{station.name}</strong><br />{station.address}, {station.postcode} {station.city}</p>
          {station.doubtfulPosition && <DoubtfulPosition />}
          <ul className="mt-4 grid gap-2">
            {NAV_APPS.map((app, i) => (
              <li key={app.id} className="rise" style={{ animationDelay: `${70 + i * 45}ms` }}>
                <a href={app.url(station)} target="_blank" rel="noopener noreferrer"
                  onClick={() => {
                    setChosen(app.id)
                    clearTimeout(timer.current)
                    timer.current = window.setTimeout(close, CONFIRM_MS)
                  }}
                  className={`group flex min-h-14 items-center justify-between rounded-lg px-4 text-lg font-semibold transition-[background-color,color,opacity,scale] duration-200 active:scale-[0.97] ${
                    chosen === app.id ? 'bg-leaf text-forest-deep' : 'bg-forest text-white hover:bg-forest-deep'} ${chosen && chosen !== app.id ? 'opacity-35' : ''}`}>
                  {app.label}
                  <span className="flex items-center gap-2 text-sm font-medium">
                    {chosen === app.id && 'Ouverture…'}
                    <RouteIcon className={`transition-transform duration-300 ${chosen === app.id ? 'translate-x-1' : 'group-hover:translate-x-1'}`} />
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </Modal>
  )
}

export const DoubtfulPosition = () => (
  <p className="mt-3 rounded-lg bg-amber-wash p-3 text-[15px] leading-snug">
    Position à vérifier : les coordonnées officielles de cette station s’écartent de plus d’un kilomètre de celles d’OpenStreetMap. Fiez-vous à l’adresse.
  </p>
)

export function AboutDialog({ onClose }: { onClose: () => void }) {
  const link = 'font-medium text-leaf-ink underline'
  return (
    <Modal title="D’où viennent les données ?" onClose={onClose}>
      <div className="mt-3 grid gap-3 leading-snug">
        <p><strong className="font-semibold">Prix, adresses, services, horaires.</strong> Déclarés par les stations au ministère de l’Économie et publiés sur <a className={link} href="https://www.prix-carburants.gouv.fr/" target="_blank" rel="noopener noreferrer">prix-carburants.gouv.fr</a> (Licence Ouverte). Chaque prix est un relevé daté : celui de la pompe peut avoir changé depuis.</p>
        <p><strong className="font-semibold">Classement.</strong> Un prix de plus de 30 jours reste affiché, mais ne peut pas être « le moins cher ».</p>
        <p><strong className="font-semibold">Distances.</strong> Calculées à vol d’oiseau. Le trajet par la route est plus long.</p>
        <p><strong className="font-semibold">Enseignes et carte.</strong> Contributeurs d’<a className={link} href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> (ODbL). Le ministère ne publie pas le nom des stations.</p>
        <p><strong className="font-semibold">Votre position.</strong> Pas de compte, pas de suivi. Votre position est arrondie avant d’être envoyée au ministère (stations) et à l’IGN (nom de la commune) ; OpenStreetMap reçoit les zones de carte affichées. Le dernier relevé reste en mémoire sur votre appareil.</p>
        <p><strong className="font-semibold">Couverture.</strong> France métropolitaine et Corse.</p>
      </div>
    </Modal>
  )
}
