import { useEffect, useId, useRef, useState } from 'react'
import type { Place } from '../lib/types'
import { searchPlaces } from '../services/geocoding'
import { SearchIcon } from './ui'

/** Champ unique : affiche le lieu courant au repos, sert de recherche dès qu'on y entre. */
export function PlaceSearch({ current, onPick }: { current: string; onPick: (p: Place) => void }) {
  const [query, setQuery] = useState<string | null>(null)
  const [results, setResults] = useState<Place[]>([])
  const [active, setActive] = useState(0)
  const [message, setMessage] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const submitWhenReady = useRef(false)
  const listId = useId()
  const editing = query !== null

  const pick = (place: Place) => {
    onPick(place)
    setQuery(null)
    setResults([])
    input.current?.blur()
  }
  const pickRef = useRef(pick)
  pickRef.current = pick

  useEffect(() => {
    setResults([])
    setMessage(null)
    setActive(0)
    if (!query || query.trim().length < 3) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const found = await searchPlaces(query, controller.signal)
        if (controller.signal.aborted) return
        if (submitWhenReady.current && found[0]) return pickRef.current(found[0])
        setResults(found)
        setMessage(found.length ? null : 'Aucun lieu trouvé. Vérifiez l’orthographe ou essayez un code postal.')
      } catch {
        if (!controller.signal.aborted) setMessage('La recherche d’adresse ne répond pas. Réessayez dans un instant.')
      } finally {
        if (!controller.signal.aborted) submitWhenReady.current = false
      }
    }, 220)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  const open = editing && (results.length > 0 || message !== null)

  return (
    <form
      role="search"
      className="relative min-w-0 flex-1"
      onSubmit={(e) => {
        e.preventDefault()
        const choice = results[active]
        if (choice) pick(choice)
        else submitWhenReady.current = true
      }}
    >
      <SearchIcon className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate" width={20} height={20} />
      <input
        ref={input}
        id="place-search"
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        role="combobox"
        aria-label="Rechercher une ville, une adresse ou un code postal"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={results.length ? `${listId}-${active}` : undefined}
        placeholder="Ville, adresse, code postal"
        className="h-12 w-full rounded-lg bg-white pr-2 pl-10 text-base text-ellipsis text-ink placeholder:text-slate [&::-webkit-search-cancel-button]:hidden"
        value={query ?? current}
        onFocus={() => setQuery('')}
        onBlur={() => setQuery(null)}
        onChange={(e) => {
          submitWhenReady.current = false
          setQuery(e.target.value)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') input.current?.blur()
          if (!results.length || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return
          e.preventDefault()
          setActive((a) => (a + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length)
        }}
      />
      {open && (
        <div className="absolute top-full right-0 left-0 z-30 mt-2 overflow-hidden rounded-lg bg-white text-ink shadow-xl max-[480px]:-right-14" onMouseDown={(e) => e.preventDefault()}>
          {message && <p role="status" className="p-4 text-[15px]">{message}</p>}
          <ul id={listId} role="listbox" aria-label="Lieux proposés">
            {results.map((r, i) => (
              <li key={`${r.lat},${r.lon}`} id={`${listId}-${i}`} role="option" aria-selected={i === active} onClick={() => pick(r)} onMouseEnter={() => setActive(i)}
                className={`flex min-h-12 flex-col justify-center px-4 py-2 leading-tight ${i === active ? 'bg-mint' : ''}`}>
                <span className="font-medium">{r.label}</span>
                {r.detail && <span className="text-sm text-slate">{r.detail}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  )
}
