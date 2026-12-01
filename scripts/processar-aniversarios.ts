import { db } from '../src/lib/db'
import { processarAniversarios } from '../src/modules/comunicacao'
import { processarPorSalao, sairJob } from './operational-job'

await sairJob('aniversarios', signal => processarPorSalao(
  signal,
  () => db.salon.findMany({ select: { id: true }, orderBy: { id: 'asc' } }),
  async id => {
    const { enfileiradas, motivo } = await processarAniversarios(id)
    return { quantidade: enfileiradas, motivo }
  },
), () => db.$disconnect())
