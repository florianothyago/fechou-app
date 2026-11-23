import { db } from '@/lib/db'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import type { ArmazenamentoDeFotos } from '../application/ports/ArmazenamentoDeFotos'
import { reconciliarFotoNaLixeira, RETENCAO_FOTOS_MS } from './PrismaFotosV3'

export async function expurgarFotosRemovidas(storage: ArmazenamentoDeFotos, agora = new Date()) {
  const corte = new Date(agora.getTime() - RETENCAO_FOTOS_MS)
  const vencidas = await db.servicoFoto.findMany({
    where: { removidaEm: { lt: corte } },
    select: { id: true, salonId: true, caminho: true },
  })
  let apagadas = 0
  let falhas = 0
  for (const { id, salonId, caminho } of vencidas) {
    try {
      apagadas += await withSerializableTx(db, async tx => {
        const exclusao = await tx.servicoFoto.deleteMany({
          where: { id, salonId, removidaEm: { lt: corte } },
        })
        if (exclusao.count) {
          const resultados = await Promise.allSettled([storage.remover(caminho), storage.apagarDaLixeira(caminho)])
          const falha = resultados.find(resultado => resultado.status === 'rejected')
          if (falha) throw falha.reason
        }
        return exclusao.count
      })
    } catch {
      falhas += 1
    }
  }
  const pendentes = await db.servicoFoto.findMany({
    where: { removidaEm: { gte: corte }, ordem: { lt: 0 } },
    select: { id: true, salonId: true, caminho: true, ordem: true, removidaEm: true },
  })
  for (const foto of pendentes) {
    if (!foto.removidaEm) continue
    try {
      await reconciliarFotoNaLixeira({ ...foto, removidaEm: foto.removidaEm }, storage)
    } catch {
      falhas += 1
    }
  }
  return { apagadas, falhas }
}
