import type { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import type { ArmazenamentoDeFotos } from '../application/ports/ArmazenamentoDeFotos'
import { ORDEM_EXPURGO_FOTO, reconciliarFotoNaLixeira, RETENCAO_FOTOS_MS } from './PrismaFotosV3'

const TAMANHO_LOTE = 100

export async function expurgarFotosRemovidas(
  storage: ArmazenamentoDeFotos,
  agora = new Date(),
  { signal }: { signal?: AbortSignal } = {},
) {
  const corte = new Date(agora.getTime() - RETENCAO_FOTOS_MS)
  let apagadas = 0
  let falhas = 0

  async function percorrer(
    where: Prisma.ServicoFotoWhereInput,
    processar: (foto: { id: string; salonId: string; caminho: string; ordem: number; removidaEm: Date | null }) => Promise<void>,
  ) {
    let ultimoId: string | undefined
    while (true) {
      signal?.throwIfAborted()
      const lote = await db.servicoFoto.findMany({
        where: { ...where, ...(ultimoId ? { id: { gt: ultimoId } } : {}) },
        select: { id: true, salonId: true, caminho: true, ordem: true, removidaEm: true },
        orderBy: { id: 'asc' },
        take: TAMANHO_LOTE,
      })
      for (const foto of lote) {
        signal?.throwIfAborted()
        try {
          await processar(foto)
        } catch {
          falhas++
        }
      }
      if (lote.length < TAMANHO_LOTE) return
      ultimoId = lote.at(-1)!.id
    }
  }

  const vencidas = { removidaEm: { lte: corte } }
  await percorrer(vencidas, async ({ id, salonId, caminho }) => {
    const where = { ...vencidas, id, salonId }
    // Persiste uma marca retomável antes do I/O. O caminho é único e a restauração não pode reativá-lo.
    const marcada = await db.servicoFoto.updateMany({ where, data: { ordem: ORDEM_EXPURGO_FOTO } })
    if (!marcada.count) return
    signal?.throwIfAborted()
    const remocoes = await Promise.allSettled([storage.remover(caminho), storage.apagarDaLixeira(caminho)])
    if (remocoes.some(resultado => resultado.status === 'rejected')) throw new Error('Falha de armazenamento')
    signal?.throwIfAborted()
    const exclusao = await db.servicoFoto.deleteMany({ where: { ...where, ordem: ORDEM_EXPURGO_FOTO } })
    apagadas += exclusao.count
  })

  await percorrer({ removidaEm: { gt: corte }, ordem: { lt: 0 } }, async foto => {
    if (foto.removidaEm) await reconciliarFotoNaLixeira({ ...foto, removidaEm: foto.removidaEm }, storage)
  })
  return { apagadas, falhas }
}
