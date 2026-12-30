export type FuelId = 'gazole' | 'sp95' | 'e10' | 'sp98' | 'e85' | 'gplc'

export interface LatLon {
  lat: number
  lon: number
}

export interface FuelPrice {
  /** Prix en euros par litre. */
  value: number
  /** Heure de Paris du relevé, au format « AAAA-MM-JJTHH:MM:SS », sans fuseau. */
  updatedAt: string
}

export interface OpeningDay {
  day: string
  /** `null` : la source ne renseigne pas ce jour. */
  hours: string | null
}

export interface Station extends LatLon {
  id: number
  address: string
  postcode: string
  city: string
  motorway: boolean
  services: string[]
  automate24: boolean
  openingDays: OpeningDay[]
  prices: Record<FuelId, FuelPrice | null>
  /** Carburants signalés en rupture temporaire. */
  shortages: FuelId[]
}

/** Station enrichie de tout ce qui dépend de l'utilisateur et du carburant choisi. */
export interface StationView extends Station {
  name: string
  /** Vrai si aucune enseigne n'est connue pour cette station. */
  unnamed: boolean
  /** La position officielle s'écarte nettement de celle d'OpenStreetMap. */
  doubtfulPosition: boolean
  /** Distance à vol d'oiseau depuis l'utilisateur ; `null` sans position de référence. */
  distanceKm: number | null
  price: FuelPrice | null
  shortage: boolean
  /** Prix trop ancien pour participer au classement. */
  outdated: boolean
  level: PriceLevel | null
}

export type PriceLevel = 'low' | 'mid' | 'high'
export type SortKey = 'distance' | 'price'

export interface Place extends LatLon {
  label: string
  detail?: string
}
