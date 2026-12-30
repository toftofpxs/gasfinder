import type { ReactNode, SVGProps } from 'react'
import { formatPrice } from '../lib/format'

const Icon = (props: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props} />
)
type P = SVGProps<SVGSVGElement>

export const LocateIcon = (p: P) => <Icon {...p}><circle cx="12" cy="12" r="6" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /></Icon>
export const SearchIcon = (p: P) => <Icon {...p}><circle cx="11" cy="11" r="6.500" /><path d="m20 20-4.300-4.300" /></Icon>
export const RouteIcon = (p: P) => <Icon {...p}><path d="M6 20v-7a4 4 0 0 1 4-4h9" /><path d="m15 5 4 4-4 4" /></Icon>
export const BackIcon = (p: P) => <Icon {...p}><path d="M19 12H5M11 6l-6 6 6 6" /></Icon>
export const CloseIcon = (p: P) => <Icon {...p}><path d="M6 6l12 12M18 6 6 18" /></Icon>
export const RefreshIcon = (p: P) => <Icon {...p}><path d="M20 11a8 8 0 1 0-.7 4.500" /><path d="M20 4v7h-7" /></Icon>
export const InfoIcon = (p: P) => <Icon {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.800v.1" /></Icon>

/** Une épingle de carte et une goutte : la même forme, retournée. */
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true" className="shrink-0">
      <path d="M20 38C13.500 29.700 6 23.500 6 14.700a14 14 0 0 1 28 0C34 23.500 26.500 29.700 20 38Z" fill="var(--color-leaf)" />
      <path d="M20 4.800c3.200 4 6.700 7.500 6.700 11.800a6.700 6.700 0 0 1-13.400 0c0-4.300 3.500-7.800 6.700-11.800Z" fill="#fff" />
    </svg>
  )
}

export function Price({ value, className = '', unit = false }: { value: number; className?: string; unit?: boolean }) {
  const label = formatPrice(value)
  return (
    <span className={`price ${className}`}>
      <span aria-hidden="true">{label.slice(0, -1)}<sup>{label.slice(-1)}</sup>{unit && <span className="ml-1 font-sans text-sm font-medium">€/L</span>}</span>
      <span className="sr-only">{label} euros par litre</span>
    </span>
  )
}

export function Notice({ tone = 'info', title, children, action }: {
  tone?: 'info' | 'warn'
  title: string
  children?: ReactNode
  action?: { label: string; onClick: () => void }
}) {
  return (
    <div role="status" className={`rounded-lg p-4 max-[899px]:-order-1 ${tone === 'warn' ? 'bg-amber-wash' : 'bg-mint'}`}>
      <p className="font-semibold">{title}</p>
      {children && <p className="mt-1 text-[15px] leading-snug">{children}</p>}
      {action && (
        <button type="button" onClick={action.onClick} className="mt-3 min-h-11 rounded-lg bg-forest px-4 font-semibold text-white hover:bg-forest-deep">
          {action.label}
        </button>
      )}
    </div>
  )
}

export function Segmented<T extends string | number>({ legend, options, value, onChange, dark = false }: {
  legend: string
  options: readonly { value: T; label: string }[]
  value: T | null
  onChange: (v: T) => void
  dark?: boolean
}) {
  return (
    <fieldset className="min-w-0 flex-1">
      <legend className="sr-only">{legend}</legend>
      <div className={`flex rounded-lg p-1 ${dark ? 'bg-forest-deep' : 'bg-line/70'}`}>
        {options.map((o) => (
          <label key={o.value} className={`flex min-h-10 min-w-0 flex-auto cursor-pointer items-center justify-center rounded-md px-1 text-center font-sign text-[15px] font-semibold whitespace-nowrap has-focus-visible:outline-3 has-focus-visible:outline-leaf ${
            o.value === value
              ? dark ? 'bg-leaf text-forest-deep' : 'bg-white text-forest shadow-sm'
              : dark ? 'text-white/85 hover:text-white' : 'text-slate hover:text-ink'
          }`}>
            <input type="radio" className="sr-only" name={legend} checked={o.value === value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
