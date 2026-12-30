import type { NameLookup } from '../lib/ranking'
import { getJson } from './http'

/* Le flux officiel ne contient pas l'enseigne. Voir scripts/update-brands.mjs. */
export interface NamesFile {
  generatedAt: string
  stations: Record<string, number[]>
  doubtfulPositions: number[]
}

export async function loadNames(): Promise<NameLookup> {
  const file = (await getJson(`${import.meta.env.BASE_URL}enseignes.json`)) as NamesFile
  const names = new Map<number, string>()
  for (const [name, ids] of Object.entries(file.stations)) for (const id of ids) names.set(id, name)
  const doubtful = new Set(file.doubtfulPositions)
  return (id) => ({ name: names.get(id) ?? null, doubtful: doubtful.has(id) })
}
