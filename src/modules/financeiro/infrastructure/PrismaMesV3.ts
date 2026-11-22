import { db } from '@/lib/db'
import type { Prisma } from '@prisma/client'
import { assertActiveIdentity } from '@/modules/identidade'
import { ConflictError, NotFoundError } from '@/shared/errors/domain-errors'
import { requireRole, type TenantRequestContext } from '@/shared/http/tenant-context'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import { montarMes } from '../application/queries/mes-v3'
import { boundsCaixa, centavos, reais } from '../application/use-cases/CaixaV3'
import { validarMes } from '../application/use-cases/DespesasV3'
import { PrismaFinanceiroTx } from './PrismaFinanceiroTx'

export async function consultarMes(ctx: TenantRequestContext, mes: string) {
  requireRole(ctx, ['gestor'])
  validarMes(mes)
  return withSerializableTx(db, async (tx) => {
    assertActiveIdentity(ctx, await new PrismaFinanceiroTx(tx, ctx).activeIdentity(ctx.userId))
    return consultarMesNaTransacao(tx, ctx, mes)
  })
}

export async function consultarMesNaTransacao(tx: Prisma.TransactionClient, ctx: TenantRequestContext, mes: string) {
  validarMes(mes)
  const salonId = ctx.salonId
  const s = await tx.salon.findUnique({ where: { id: salonId }, select: { timeZone: true } })
  if (!s) throw new NotFoundError('Salão não encontrado')
  const [year, month] = mes.split('-').map(Number)
  const start = new Date(Date.UTC(year, month - 1, 1))
  const end = new Date(Date.UTC(year, month, 1))
  const cashStart = boundsCaixa(start.toISOString().slice(0, 10), s.timeZone).start
  const cashEnd = boundsCaixa(end.toISOString().slice(0, 10), s.timeZone).start

  const [payments, ledger, expenses, rents, payouts, balances, legacy, previousPayments, previousReversals] = await Promise.all([
    tx.pagamento.findMany({
      where: { agendamento: { salonId, status: 'finalizado', profissional: { salonId, geraFinanceiro: true }, dataHora: { gte: start, lt: end } } },
      select: { valorServicos: true, valorGorjeta: true, valorTotal: true, agendamento: { select: { id: true, dataHora: true, profissional: { select: { id: true, nome: true } } } } },
    }),
    tx.ledger.findMany({
      where: { salonId, agendamento: { salonId, dataHora: { gte: start, lt: end } }, OR: [{ tipoMovimento: 'comissao_profissional' }, { tipoMovimento: 'estorno' }] },
      select: { valor: true, tipoMovimento: true, agendamentoId: true, profissionalId: true, estornoDe: { select: { tipoMovimento: true } } },
    }),
    tx.despesa.findMany({ where: { salonId, competencia: mes }, select: { tipo: true, valorCentavos: true } }),
    tx.profissional.findMany({ where: { salonId, ativo: true, tipoVinculo: 'sublocada' }, select: { id: true, nome: true, aluguelMensal: true } }),
    tx.ledger.findMany({
      where: { salonId, createdAt: { gte: cashStart, lt: cashEnd }, OR: [{ tipoMovimento: 'pagamento_profissional' }, { tipoMovimento: 'estorno', estornoDe: { tipoMovimento: 'pagamento_profissional' } }] },
      select: { valor: true },
    }),
    tx.saldoProfissional.findMany({ where: { salonId }, select: { saldoAPagar: true } }),
    tx.ledger.findMany({
      where: { salonId, createdAt: { gte: cashStart, lt: cashEnd }, OR: [{ tipoMovimento: 'despesa' }, { tipoMovimento: 'estorno', estornoDe: { tipoMovimento: 'despesa' } }] },
      select: { valor: true },
    }),
    tx.pagamento.findMany({
      where: { agendamento: { salonId, status: 'finalizado', profissional: { salonId, geraFinanceiro: true }, dataHora: { gte: new Date(Date.UTC(year, month - 2, 1)), lt: start } } },
      select: { valorServicos: true, valorTotal: true, agendamentoId: true },
    }),
    tx.ledger.findMany({
      where: { salonId, tipoMovimento: 'estorno', estornoDe: { tipoMovimento: 'receita' }, agendamento: { salonId, dataHora: { gte: new Date(Date.UTC(year, month - 2, 1)), lt: start } } },
      select: { valor: true, agendamentoId: true },
    }),
  ])

  const sublocadasAtivas = rents.filter((r): r is { id: string; nome: string; aluguelMensal: number } => Boolean(r.id && r.nome))
  const sublocadaPayments =
    sublocadasAtivas.length > 0
      ? await tx.pagamento.findMany({
          where: { agendamento: { salonId, status: 'finalizado', profissional: { salonId, tipoVinculo: 'sublocada', geraFinanceiro: false }, dataHora: { gte: start, lt: end } } },
          select: { valorServicos: true, agendamento: { select: { dataHora: true, profissional: { select: { id: true, nome: true } } } } },
        })
      : []

  expenses.push({ tipo: 'variavel', valorCentavos: -legacy.reduce((n, r) => n + centavos(r.valor), 0) })

  let estornoReceita = 0
  let estornoGorjeta = 0
  const estornosPorDia: { data: string; valor: number; profissionalId: string }[] = []
  for (const row of ledger.filter((r) => r.tipoMovimento === 'estorno' && r.estornoDe?.tipoMovimento === 'receita')) {
    const p = payments.find((x) => x.agendamento.id === row.agendamentoId)
    if (!p || !p.valorTotal) throw new ConflictError('Estorno sem pagamento correspondente')
    estornosPorDia.push({
      data: p.agendamento.dataHora.toISOString().slice(0, 10),
      profissionalId: p.agendamento.profissional.id,
      valor: reais(centavos((row.valor * p.valorServicos) / p.valorTotal)),
    })
    estornoReceita += centavos((row.valor * p.valorServicos) / p.valorTotal)
    estornoGorjeta += centavos((row.valor * p.valorGorjeta) / p.valorTotal)
  }

  const partesProfissionais: Record<string, number> = {}
  for (const row of ledger.filter((r) => r.profissionalId && (r.tipoMovimento === 'comissao_profissional' || r.estornoDe?.tipoMovimento === 'comissao_profissional'))) {
    partesProfissionais[row.profissionalId!] = (partesProfissionais[row.profissionalId!] ?? 0) - centavos(row.valor)
  }
  for (const p of payments) {
    partesProfissionais[p.agendamento.profissional.id] = (partesProfissionais[p.agendamento.profissional.id] ?? 0) - centavos(p.valorGorjeta)
  }
  for (const row of ledger.filter((r) => r.tipoMovimento === 'estorno' && r.estornoDe?.tipoMovimento === 'receita')) {
    const p = payments.find((x) => x.agendamento.id === row.agendamentoId)
    if (p && p.valorTotal) {
      partesProfissionais[p.agendamento.profissional.id] = (partesProfissionais[p.agendamento.profissional.id] ?? 0) - centavos((row.valor * p.valorGorjeta) / p.valorTotal)
    }
  }

  const faturamentoAnterior =
    previousPayments.reduce((n, p) => n + centavos(p.valorServicos), 0) +
    previousReversals.reduce((n, r) => {
      const p = previousPayments.find((x) => x.agendamentoId === r.agendamentoId)
      return n + (p && p.valorTotal ? centavos((r.valor * p.valorServicos) / p.valorTotal) : 0)
    }, 0)

  return montarMes(mes, {
    estornosPorDia,
    faturamentoAnterior: reais(faturamentoAnterior),
    partesProfissionais: Object.fromEntries(Object.entries(partesProfissionais).map(([id, v]) => [id, reais(v)])),
    pagamentos: payments.map((p) => ({
      data: p.agendamento.dataHora.toISOString().slice(0, 10),
      servicos: p.valorServicos,
      gorjeta: p.valorGorjeta,
      profissional: p.agendamento.profissional,
    })),
    sublocadasAtivas,
    pagamentosSublocadas: sublocadaPayments.map((p) => ({
      data: p.agendamento.dataHora ? p.agendamento.dataHora.toISOString().slice(0, 10) : start.toISOString().slice(0, 10),
      servicos: p.valorServicos,
      profissional: p.agendamento.profissional,
    })),
    creditos: reais(
      -ledger
        .filter((r) => r.tipoMovimento === 'comissao_profissional' || r.estornoDe?.tipoMovimento === 'comissao_profissional')
        .reduce((n, r) => n + centavos(r.valor), 0),
    ),
    estornoReceita: reais(estornoReceita),
    estornoGorjeta: reais(estornoGorjeta),
    aluguel: reais(rents.reduce((n, r) => n + centavos(r.aluguelMensal), 0)),
    despesas: expenses,
    repasses: reais(-payouts.reduce((n, r) => n + centavos(r.valor), 0)),
    saldo: reais(balances.reduce((n, r) => n + centavos(r.saldoAPagar), 0)),
  })
}
