const nf = (digits: number) =>
  new Intl.NumberFormat('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
const f1 = nf(1)
const f2 = nf(2)
const f3 = nf(3)

export const formatPrice = (v: number) => f3.format(v)
export const formatEuros = (v: number) => `${f2.format(v)} €`

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(10, Math.round(km * 100) * 10)} m`.replace('1000 m', '1,0 km')
  return `${km < 10 ? f1.format(km) : Math.round(km)} km`
}

const SMALL = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'et', 'en', 'sur', 'sous', 'aux', 'au', 'à'])

const capitalize = (word: string) =>
  word.replace(/(^|[-'’(])(\p{L})/gu, (_, sep: string, c: string) => sep + c.toUpperCase())

/** Les adresses officielles mélangent MAJUSCULES et minuscules ; on n'adoucit que le tout-majuscule. */
export function tidyCase(text: string): string {
  const t = text.trim().replace(/\s+/g, ' ')
  if (t !== t.toUpperCase()) return t
  return t
    .toLowerCase()
    .split(' ')
    .map((word, i) => {
      if (i > 0 && SMALL.has(word)) return word
      if (/^[a-z]{1,3}\d+$/.test(word)) return word.toUpperCase()
      if (i > 0 && /^[ld]['’]/.test(word)) return word.slice(0, 2) + capitalize(word.slice(2))
      return capitalize(word)
    })
    .join(' ')
}
