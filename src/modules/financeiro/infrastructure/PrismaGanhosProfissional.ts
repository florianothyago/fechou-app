import { proximoVencimentoRepasse } from '../application/queries/proximo-repasse'
import { db } from '@/shared/db/client'
import { identidade } from '@/modules/identidade'
import { civilDayBounds, toCivilDate, toIanaTimeZone } from '@/shared/civil-time'
import { parseCivilDate } from '@/shared/civil-time/agenda-time'
import { ForbiddenError, NotFoundError } from '@/shared/errors/domain-errors'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { calcularPrevisaoHoje, janelaGanhos, montarGanhos, serieSemanal } from '../application/use-cases/GanhosProfissional'

type OpenApptRow = {
  servico?: {
    precoBase?: number
    reguas?: Array<{ percentualC?: number }>
    reguasCompartilhadas?: Array<{ regua?: { percentualC?: number } }>
  }
  adicionais?: Array<{ adicional?: { preco?: number; modoComissao?: string; valorFixo?: number } }>
}

export async function ganhosProfissional(ctx: TenantRequestContext, periodo: string, ref: string) {
  if (ctx.role !== 'profissional' || !ctx.profissionalId) throw new ForbiddenError('Acesso restrito à profissional')
  await identidade.authorizeActiveSession(ctx)
  const window = janelaGanhos(periodo, ref)
  const salon = await db.salon.findFirst({ where: { id: ctx.salonId }, select: { timeZone: true } })
  if (!salon) throw new NotFoundError('Salão não encontrado')
  if (!salon.timeZone) throw new Error('Fuso do salão não configurado')
  const zone = toIanaTimeZone(salon.timeZone)
  const start = civilDayBounds(toCivilDate(window.de), zone).start
  const next = parseCivilDate(window.ate)
  next.setUTCDate(next.getUTCDate() + 1)
  const nextIso = next.toISOString().slice(0, 10)
  const end = civilDayBounds(toCivilDate(nextIso), zone).start
  const openStart = new Date(`${window.de}T00:00:00Z`)
  const openEnd = new Date(`${nextIso}T00:00:00Z`)

  const openQuery =
    periodo === 'dia' && db.agendamento?.findMany
      ? db.agendamento.findMany({
          where: {
            salonId: ctx.salonId,
            profissionalId: ctx.profissionalId,
            profissional: { salonId: ctx.salonId, geraFinanceiro: true },
            status: { in: ['agendado', 'confirmado', 'em_atendimento', 'em_andamento'] },
            dataHora: { gte: openStart, lt: openEnd },
          },
          select: {
            servico: {
              select: {
                precoBase: true,
                reguas: {
                  where: { servico: { salonId: ctx.salonId } },
                  orderBy: { nome: 'asc' },
                  select: { percentualC: true },
                  take: 1,
                },
                reguasCompartilhadas: {
                  where: { salonId: ctx.salonId, regua: { salonId: ctx.salonId } },
                  orderBy: { regua: { nome: 'asc' } },
                  select: { regua: { select: { percentualC: true } } },
                  take: 1,
                },
              },
            },
            adicionais: { select: { adicional: { select: { preco: true, modoComissao: true, valorFixo: true } } } },
          },
        })
      : Promise.resolve([])

  const [rows, saldo, regra, openRows] = await Promise.all([
    db.ledger.findMany({
      where: {
        salonId: ctx.salonId,
        profissionalId: ctx.profissionalId,
        OR: [{ tipoMovimento: 'comissao_profissional' }, { tipoMovimento: 'estorno', estornoDe: { tipoMovimento: 'comissao_profissional' } }],
        agendamento: { salonId: ctx.salonId, cliente: { salonId: ctx.salonId }, servico: { salonId: ctx.salonId }, pagamentos: { some: { dataPagamento: { gte: start, lt: end } } } },
      },
      select: {
        valor: true,
        tipoMovimento: true,
        agendamento: {
          select: {
            id: true,
            profissionalId: true,
            cliente: { select: { id: true, nome: true } },
            servico: { select: { id: true, nome: true } },
            pagamentos: { select: { dataPagamento: true, valorGorjeta: true }, orderBy: { dataPagamento: 'asc' }, take: 2 },
          },
        },
      },
    }),
    db.saldoProfissional.findFirst({ where: { salonId: ctx.salonId, profissionalId: ctx.profissionalId }, select: { saldoAPagar: true } }),
    db.regraRepasse.findFirst({ where: { salonId: ctx.salonId, profissionalId: ctx.profissionalId } }),
    openQuery,
  ])

  const entries = rows.map((row) => {
    const a = row.agendamento
    if (!a || a.pagamentos.length !== 1) throw new Error('Pagamento do atendimento não pode ser determinado')
    return { valor: row.valor, tipoMovimento: row.tipoMovimento, agendamento: { ...a, pagamento: a.pagamentos[0] } }
  })

  const result = montarGanhos(window, salon.timeZone, ctx.profissionalId, entries, saldo?.saldoAPagar ?? 0)
  const abertos = ((openRows ?? []) as OpenApptRow[]).map((a) => {
    const precoBase = a.servico?.precoBase ?? 0
    const precoAddsVariavel = (a.adicionais ?? []).reduce(
      (sum, ad) => (ad.adicional?.modoComissao === 'fixo' ? sum : sum + (ad.adicional?.preco ?? 0)),
      0,
    )
    const comissaoFixa = (a.adicionais ?? []).reduce(
      (sum, ad) =>
        ad.adicional?.modoComissao === 'fixo'
          ? sum + Math.min(Math.max(0, ad.adicional?.valorFixo ?? 0), Math.max(0, ad.adicional?.preco ?? 0))
          : sum,
      0,
    )
    const percentualComissao = a.servico?.reguas?.[0]?.percentualC ?? a.servico?.reguasCompartilhadas?.[0]?.regua?.percentualC ?? 50
    return { precoServico: precoBase + precoAddsVariavel, percentualComissao, comissaoFixa }
  })
  const previsaoDia = periodo === 'dia' ? calcularPrevisaoHoje(result.total, result.atendimentos, abertos) : {}

  return {
    ...result,
    ...previsaoDia,
    ...(periodo === 'mes' ? { serieSemanal: serieSemanal(result.serie, window) } : {}),
    proximoRepasse: regra ? proximoVencimentoRepasse(regra, salon.timeZone) : null,
  }
}
