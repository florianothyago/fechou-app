import { db } from '@/lib/db'

/** Quanto tempo a checagem fica em memória: uma troca de senha derruba as sessões antigas em até este prazo. */
const VALIDADE_MS = 15_000
const cache = new Map<string, { desde: number | null; lidoEm: number }>()

/**
 * Sessão emitida antes da última troca de senha deixa de valer (D-03). Compara em segundos, a resolução do `iat`.
 * Falha de leitura não derruba a sessão: com o banco fora, a operação falha nos casos de uso, que validam a identidade.
 */
export async function sessaoRevogada(userId: string, iat: number | undefined, agora = Date.now()): Promise<boolean> {
  if (iat === undefined) return false
  let item = cache.get(userId)
  if (!item || agora - item.lidoEm > VALIDADE_MS) {
    try {
      const usuario = await db.usuario.findUnique({ where: { id: userId }, select: { sessoesValidasDesde: true } })
      item = { desde: usuario?.sessoesValidasDesde?.getTime() ?? null, lidoEm: agora }
      cache.set(userId, item)
    } catch {
      return false
    }
  }
  return item.desde !== null && iat < Math.floor(item.desde / 1000)
}
