import { db } from '../src/lib/db'
import { processarDespesasRecorrentes } from '../src/modules/financeiro'
import { processarPorSalao, sairJob } from './operational-job'

await sairJob('despesas_recorrentes', signal => {
  const args = process.argv.slice(2)
  if (args.length > 1 || (args.length === 1 && !/^--mes=\d{4}-(0[1-9]|1[0-2])$/.test(args[0]))) {
    return Promise.resolve({ falhas: 1, motivo: 'invalid_month' })
  }
  const mes = args[0]?.slice('--mes='.length)
  return processarPorSalao(signal, () => db.salon.findMany({ select: { id: true }, orderBy: { id: 'asc' } }), async id => {
    const { criadas } = await processarDespesasRecorrentes(id, mes)
    return { quantidade: criadas }
  })
}, () => db.$disconnect())
