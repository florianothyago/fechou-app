import { HttpError } from './http-error'

/** Trava contra laço sem fim: com páginas de 50, cobre 10 mil itens. */
export const MAXIMO_DE_PAGINAS = 200

export interface Pagina<T> {
  itens: readonly T[]
  nextCursor: string | null
}

/**
 * Lê uma lista paginada por cursor até o fim e junta as páginas, sem repetir `id`.
 * Ou devolve tudo, ou falha: lista pela metade esconderia cadastros e levaria a duplicá-los.
 */
export async function lerTodasAsPaginas<T extends { id: string }>(
  buscar: (cursor: string | null) => Promise<Pagina<T>>,
  signal?: AbortSignal,
): Promise<T[]> {
  const porId = new Map<string, T>()
  const cursoresVistos = new Set<string>()
  let cursor: string | null = null
  for (let pagina = 0; pagina < MAXIMO_DE_PAGINAS; pagina += 1) {
    if (signal?.aborted) throw new HttpError('aborted')
    const resposta: Pagina<T> = await buscar(cursor)
    for (const item of resposta.itens) porId.set(item.id, item)
    cursor = resposta.nextCursor
    if (cursor === null) return [...porId.values()]
    if (cursoresVistos.has(cursor)) throw new HttpError('invalid-response')
    cursoresVistos.add(cursor)
  }
  throw new HttpError('invalid-response')
}
