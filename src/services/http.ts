/** `network` : l'utilisateur est hors ligne ou injoignable. `source` : le service répond mal. */
export class FetchError extends Error {
  constructor(readonly kind: 'network' | 'source', message: string) {
    super(message)
  }
}

const TIMEOUT_MS = 15_000

export async function getJson(url: string, signal?: AbortSignal, retries = 1): Promise<unknown> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS)
  try {
    const res = await fetch(url, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout })
    if (!res.ok) throw new FetchError('source', `HTTP ${res.status}`)
    try {
      return await res.json()
    } catch {
      throw new FetchError('source', 'Réponse illisible')
    }
  } catch (err) {
    if (signal?.aborted) throw err
    if (retries > 0 && navigator.onLine !== false && !timeout.aborted) return getJson(url, signal, retries - 1)
    if (err instanceof FetchError) throw err
    // Connecté mais service muet : c'est la source qui est en cause, pas l'utilisateur.
    throw new FetchError(timeout.aborted ? 'source' : 'network', String(err))
  }
}
