import type { FuelId } from './types'

export interface Fuel {
  id: FuelId
  label: string
  /** Nom du carburant dans le champ « ruptures » de l'API. */
  apiName: string
}

export const FUELS: readonly Fuel[] = [
  { id: 'gazole', label: 'Gazole', apiName: 'Gazole' },
  { id: 'e10', label: 'SP95-E10', apiName: 'E10' },
  { id: 'sp95', label: 'SP95', apiName: 'SP95' },
  { id: 'sp98', label: 'SP98', apiName: 'SP98' },
  { id: 'e85', label: 'E85', apiName: 'E85' },
  { id: 'gplc', label: 'GPLc', apiName: 'GPLc' },
]

export const fuelLabel = (id: FuelId) => FUELS.find((f) => f.id === id)!.label

export const RADII = [5, 10, 20, 30, 50] as const
