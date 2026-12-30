/*
 * L'API publie l'heure de Paris en l'étiquetant « +00:00 ». L'interpréter comme de
 * l'UTC décalerait chaque relevé d'une ou deux heures. On garde donc l'heure murale
 * telle quelle et on la compare à l'heure murale de Paris.
 */
const WALL = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/

export function toWallClock(raw: string): string | null {
  const m = WALL.exec(raw)
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] ?? '00'}` : null
}

const parisFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Paris',
  dateStyle: 'short',
  timeStyle: 'medium',
})

const parisWallClock = (at: Date) => parisFormat.format(at).replace(' ', 'T')

const wallMs = (wall: string) => Date.parse(`${wall}Z`)
const dayMs = (wall: string) => Date.parse(`${wall.slice(0, 10)}T00:00:00Z`)

export function ageInDays(wall: string, now = new Date()): number {
  return (wallMs(parisWallClock(now)) - wallMs(wall)) / 86_400_000
}

export function formatUpdate(wall: string, now = new Date()): string {
  const days = Math.round((dayMs(parisWallClock(now)) - dayMs(wall)) / 86_400_000)
  const time = `${wall.slice(11, 13)} h ${wall.slice(14, 16)}`
  if (days === 0) return `aujourd’hui à ${time}`
  if (days === 1) return `hier à ${time}`
  const date = new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    ...(wall.slice(0, 4) !== parisWallClock(now).slice(0, 4) && { year: 'numeric' }),
  }).format(wallMs(wall))
  return `le ${date} à ${time}`
}
