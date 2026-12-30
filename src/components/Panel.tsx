import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'

export type Snap = 'peek' | 'half' | 'full'
const ORDER: Snap[] = ['peek', 'half', 'full']
const NEXT_LABEL = { peek: 'Afficher la liste', half: 'Agrandir la liste', full: 'Réduire la liste' }

export const snapHeight = (snap: Snap, available: number) =>
  Math.round(snap === 'peek' ? Math.min(100, available * 0.3) : snap === 'half' ? Math.min(available * 0.67, 412) : available)

/** Colonne fixe à partir de 900 px ; en dessous, tiroir à trois crans que l'on tire ou que l'on touche. */
export function Panel({ snap, onSnap, available, overlay, overlayKey, children }: {
  snap: Snap
  onSnap: (s: Snap) => void
  available: number
  overlay: ReactNode
  /** Change avec la fiche affichée, pour repartir du haut. */
  overlayKey: number | null
  children: ReactNode
}) {
  const [drag, setDrag] = useState<number | null>(null)
  const start = useRef<{ y: number; height: number; moved: boolean }>(null)
  const detail = useRef<HTMLDivElement>(null)
  const height = drag ?? snapHeight(snap, available)

  useEffect(() => {
    detail.current?.scrollTo(0, 0)
  }, [overlayKey])

  const onDown = (e: PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    start.current = { y: e.clientY, height, moved: false }
  }
  const onMove = (e: PointerEvent) => {
    if (!start.current) return
    const delta = start.current.y - e.clientY
    if (Math.abs(delta) > 6) start.current.moved = true
    if (start.current.moved) setDrag(Math.max(60, Math.min(available, start.current.height + delta)))
  }
  const onEnd = () => {
    if (start.current?.moved && drag !== null) {
      const distance = (s: Snap) => Math.abs(snapHeight(s, available) - drag)
      onSnap(ORDER.reduce((best, s) => (distance(s) < distance(best) ? s : best)))
    }
    setDrag(null)
  }

  return (
    <div className="panel absolute inset-x-0 bottom-0 z-20 flex flex-col overflow-hidden rounded-t-2xl bg-mist shadow-[0_-4px_20px_rgb(7_42_33/0.18)] min-[900px]:static min-[900px]:w-[420px] min-[900px]:shrink-0 min-[900px]:rounded-none min-[900px]:shadow-none"
      data-dragging={drag !== null || undefined} style={{ '--sheet': `${height}px` } as CSSProperties}>
      <button type="button" aria-label={NEXT_LABEL[snap]} aria-expanded={snap !== 'peek'}
        className="grid h-7 w-full shrink-0 touch-none place-items-center min-[900px]:hidden"
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onEnd} onPointerCancel={onEnd}
        onClick={() => {
          if (!start.current?.moved) onSnap(ORDER[(ORDER.indexOf(snap) + 1) % ORDER.length]!)
          start.current = null
        }}>
        <span className="h-1.5 w-12 rounded-full bg-slate/50" />
      </button>
      <div className="relative min-h-0 flex-1">
        <div inert={overlay !== null} className="absolute inset-0 overflow-y-auto overscroll-contain">{children}</div>
        {overlay && <div ref={detail} className="absolute inset-0 z-20 overflow-y-auto overscroll-contain bg-mist">{overlay}</div>}
      </div>
    </div>
  )
}
