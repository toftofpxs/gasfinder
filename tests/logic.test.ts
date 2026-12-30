import { describe, expect, it } from 'vitest'
import { formatDistance, tidyCase } from '../src/lib/format'
import { distanceKm } from '../src/lib/geo'
import { NAV_APPS } from '../src/lib/navigation'
import { bestByCity, buildViews, cityKey, computeSavings, findCheapest, findNearest, priceLevels, sortViews } from '../src/lib/ranking'
import { ageInDays, formatUpdate, toWallClock } from '../src/lib/time'
import { parseOpening, parseStation } from '../src/services/stations'

const NOW = new Date('2026-12-30T17:24:00Z') // 18 h 24 à Paris
const origin = { lat: 45.75, lon: 4.85 }

const raw = (id: number, dLat: number, prix: number | null, maj = '2026-12-30T08:22:00+00:00') => ({
  id, geom: { lat: 45.75 + dLat, lon: 4.85 }, adresse: '1 RUE DE LA GARE', cp: '69003', ville: 'LYON', pop: 'R',
  gazole_prix: prix, gazole_maj: prix === null ? null : maj, services_service: null, horaires: null,
})
const views = (...rows: ReturnType<typeof raw>[]) =>
  buildViews(rows.map((r) => parseStation(r)!), 'gazole', origin, () => ({ name: 'X', doubtful: false }), NOW)

describe('dates', () => {
  it("garde l'heure de Paris malgré l'étiquette UTC", () => {
    const wall = toWallClock('2026-12-30T18:09:50+00:00')!
    expect(ageInDays(wall, NOW) * 1440).toBeCloseTo(14.17, 1)
    expect(formatUpdate(wall, NOW)).toBe('aujourd’hui à 18 h 09')
  })
  it('gère hier, et une autre année', () => {
    expect(formatUpdate('2026-12-29T23:59:00', NOW)).toBe('hier à 23 h 59')
    expect(formatUpdate('2026-12-29T23:59:00', new Date('2027-01-02T10:00:00Z'))).toMatch(/29 déc\. 2026/)
  })
  it("gère l'heure d'été", () => {
    expect(ageInDays('2026-07-01T12:00:00', new Date('2026-07-01T10:00:00Z'))).toBeCloseTo(0, 5)
  })
})

describe('distances', () => {
  it('Paris–Lyon ≈ 392 km', () => {
    expect(distanceKm({ lat: 48.8566, lon: 2.3522 }, { lat: 45.764, lon: 4.8357 })).toBeCloseTo(391.5, 0)
  })
  it('format', () => {
    expect([0.001, 0.543, 0.999, 3.14, 23.6].map(formatDistance)).toEqual(['10 m', '540 m', '1,0 km', '3,1 km', '24 km'])
  })
})

describe('classements', () => {
  it('proche et moins chère sont indépendantes', () => {
    const v = views(raw(1, 0.01, 1.9), raw(2, 0.05, 1.7), raw(3, 0.03, 1.8))
    expect(findNearest(v)!.id).toBe(1)
    expect(findCheapest(v)!.id).toBe(2)
    expect(sortViews(v, 'distance').map((s) => s.id)).toEqual([1, 3, 2])
    expect(sortViews(v, 'price').map((s) => s.id)).toEqual([2, 3, 1])
  })
  it('un prix périmé ou absent ne gagne jamais', () => {
    const v = views(raw(1, 0.01, null), raw(2, 0.02, 1.2, '2026-10-01T08:00:00+00:00'), raw(3, 0.03, 1.8))
    expect(findCheapest(v)!.id).toBe(3)
    expect(sortViews(v, 'price').map((s) => s.id)).toEqual([3, 2, 1])
  })
  it('à prix égal, la plus proche', () => {
    expect(findCheapest(views(raw(1, 0.05, 1.7), raw(2, 0.01, 1.7)))!.id).toBe(2)
  })
  it('listes vides', () => {
    expect(findNearest([])).toBeNull()
    expect(findCheapest(views(raw(1, 0, null)))).toBeNull()
  })
  it('meilleur prix de la ville et de la voisine', () => {
    const at = (id: number, dLat: number, prix: number, ville: string) => ({ ...raw(id, dLat, prix), ville })
    const v = views(at(1, 0.01, 1.9, 'LYON'), at(2, 0.03, 1.8, 'Lyon'), at(3, 0.04, 1.85, 'BRON'), at(4, 0.06, 1.75, 'Bron'), at(5, 0.05, 1.5, 'Vaulx'))
    const best = bestByCity(v, 'Lyon')
    expect(best.own!.id).toBe(2)
    expect(best.neighbour!.id).toBe(4)
    expect(bestByCity([], 'Lyon')).toEqual({ own: null, neighbour: null })
  })
  it('rapproche les variantes de noms de ville', () => {
    expect(cityKey('ST-GENIS LAVAL')).toBe(cityKey('Saint-Genis-Laval'))
    expect(cityKey('Lyon 3e Arrondissement')).toBe(cityKey('LYON'))
    expect(cityKey('Évry-Courcouronnes')).toBe('evry courcouronnes')
    expect(cityKey('Lyon')).not.toBe(cityKey('Lyons-la-Forêt'))
  })
  it('niveaux de prix', () => {
    const l = priceLevels([1.7, 1.75, 1.8, 1.85, 1.9])
    expect([1.7, 1.8, 1.9].map(l)).toEqual(['low', 'mid', 'high'])
    expect(priceLevels([1.8, 1.8, 1.8])(1.8)).toBe('mid')
  })
  it('économies sur 50 L', () => {
    const [a, b] = views(raw(1, 0.01, 1.9), raw(2, 0.05, 1.779)) as [never, never]
    const s = computeSavings(a, b, 50)!
    expect(s.nearestTotal).toBe(95)
    expect(s.cheapestTotal).toBe(88.95)
    expect(s.saved).toBe(6.05)
    expect(s.extraKm).toBeCloseTo(4.45, 1)
  })
})

describe('lecture du flux', () => {
  it('écarte les prix aberrants ou sans date', () => {
    expect(parseStation(raw(1, 0, 0.001))!.prices.gazole).toBeNull()
    expect(parseStation({ ...raw(1, 0, 1.8), gazole_maj: null })!.prices.gazole).toBeNull()
    expect(parseStation({ id: 1, geom: null })).toBeNull()
  })
  it('ruptures', () => {
    expect(parseStation({ ...raw(1, 0, null), carburants_rupture_temporaire: 'Gazole;E10' })!.shortages).toEqual(['gazole', 'e10'])
  })
  it('horaires : fermé, non renseigné, deux plages', () => {
    const h = parseOpening(JSON.stringify({ '@automate-24-24': '1', jour: [
      { '@nom': 'Lundi', '@ferme': '', horaire: [{ '@ouverture': '08.00', '@fermeture': '12.00' }, { '@ouverture': '14.00', '@fermeture': '19.00' }] },
      { '@nom': 'Mardi', '@ferme': '' }, { '@nom': 'Dimanche', '@ferme': '1' }] }))
    expect(h.automate24).toBe(true)
    expect(h.openingDays.map((d) => d.hours)).toEqual(['08 h 00 – 12 h 00, 14 h 00 – 19 h 00', null, 'Fermé'])
    expect(parseOpening(null)).toEqual({ automate24: false, openingDays: [] })
  })
  it('casse des adresses', () => {
    expect(tidyCase("ROUTE DE L'ÉGLISE SAINT-JEAN RN7")).toBe("Route de l'Église Saint-Jean RN7")
    expect(tidyCase('145, Rue Anatole France')).toBe('145, Rue Anatole France')
  })
})

it('liens de navigation', () => {
  expect(NAV_APPS.map((a) => a.url({ lat: 48.1, lon: -1.6 }))).toEqual([
    'https://www.google.com/maps/dir/?api=1&destination=48.1,-1.6',
    'https://www.waze.com/ul?ll=48.1,-1.6&navigate=yes',
    'https://maps.apple.com/?daddr=48.1,-1.6',
  ])
})
