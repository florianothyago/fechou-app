import { proximoVencimentoRepasse } from '../application/queries/proximo-repasse'
import { escalaEfetiva } from '@/modules/identidade'
import { AGENDAMENTO_STATUS,STATUS_NAO_COMPARECEU_COMPATIVEIS } from '@/lib/agendamento-status'
import { db } from '@/lib/db'
import { getDayBoundsUTC,getMonthBoundsUTC,parseLocalDateOnly } from '@/shared/civil-time/agenda-time'
import { civilDayBounds, instantToCivilDate, toCivilDate, toIanaTimeZone, toInstant } from '@/shared/civil-time'
import { ForbiddenError,NotFoundError } from '@/shared/errors/domain-errors'
import { PrismaOperationRunner } from '@/shared/events/transactional-outbox'
import { Prisma,type PrismaClient } from '@prisma/client'
import type { IDurableOperation } from '@/shared/application/ports/IDurableOperation'
import type { IUnitOfWork } from '@/shared/application/ports/IUnitOfWork'
import type { FinancialMovementsResult } from '../application/ports/FinanceiroResults'
import type { CloseInput,ClosePreview,ClosePreviewInput,FinancialContext,FinancialMovementsQuery,FinancialQuery,IFinanceiroRepository } from '../application/ports/IFinanceiroRepository'
import type { FinanceiroTx } from '../application/ports/FinanceiroTx'
import { FinanceiroUseCases } from '../application/use-cases/FinanceiroUseCases'
import { canReverseMovement,encodeMovementsCursor,parseMovementsQuery,roundMoney } from '../domain/FinancialPolicy'
import { buildFinancialSeries, getFinancialHistoryWindow } from '../domain/historico/financial-series'
import { assertActiveIdentity } from '@/modules/identidade'
import type { ActiveIdentitySnapshot } from '@/modules/identidade'
import { PrismaFinanceiroTx } from './PrismaFinanceiroTx'


export class PrismaFinanceiroRepository implements IFinanceiroRepository {
  constructor(private readonly client: PrismaClient = db) {}

  private async salonTimeZone(salonId: string) {
    const salon = await this.client.salon.findFirst({ where: { id: salonId }, select: { timeZone: true } })
    if (!salon) throw new NotFoundError('Salão não encontrado')
    if (!salon.timeZone) throw new Error('Fuso do salão não configurado')
    return toIanaTimeZone(salon.timeZone)
  }

  forActor(ctx: FinancialContext): IDurableOperation<FinanceiroTx> & IUnitOfWork<FinanceiroTx> {
    return new PrismaOperationRunner(this.client, tx => new PrismaFinanceiroTx(tx, ctx))
  }

  private async assertCurrentActor(client: PrismaClient | Prisma.TransactionClient, ctx: FinancialContext) {
    const userDelegate = (client as unknown as { usuario?: Prisma.TransactionClient['usuario'] }).usuario
    if (!userDelegate?.findUnique) return
    const user = await userDelegate.findUnique({
      where: { id: ctx.userId, salonId: ctx.salonId },
      select: { id: true, salonId: true, profissionalId: true, papel: true, profissional: { select: { salonId: true, ativo: true } } },
    })
    const snapshot: ActiveIdentitySnapshot | null = user ? {
      userId: user.id,
      salonId: user.salonId,
      papel: user.papel,
      profissionalId: user.profissionalId ?? null,
      professionalSalonId: user.profissional?.salonId ?? null,
      professionalActive: user.profissional?.ativo ?? null,
    } : null
    assertActiveIdentity(ctx, snapshot)
  }

  private app(): FinanceiroUseCases {
    return new FinanceiroUseCases(this, { forActor: this.forActor.bind(this) })
  }

  async previaFechamento(ctx: FinancialContext, input: ClosePreviewInput): Promise<ClosePreview> {
    return this.app().previaFechamento(ctx, input)
  }

  async fechar(ctx: FinancialContext, input: CloseInput, id: string) {
    return this.app().fechar(ctx, input, id)
  }

  async pagar(ctx: FinancialContext, input: { profissionalId: string; valor:number }, id: string) {
    return this.app().pagar(ctx, input, id)
  }

  async estornar(ctx: FinancialContext, originalId:string, operationId:string) {
    return this.app().estornar(ctx, originalId, operationId)
  }

  async despesa(ctx:FinancialContext,input:{valor:number;descricao:string},id:string){
    return this.app().despesa(ctx, input, id)
  }

  async fecharCaixa(ctx:FinancialContext,date:string,id:string){
    return this.app().fecharCaixa(ctx, date, id)
  }
  async saldos(ctx: FinancialContext) {
  await this.assertCurrentActor(this.client,ctx)
  const salonId = ctx.salonId
  const saldos = await this.client.saldoProfissional.findMany({
    where: { salonId },
    include: {
      profissional: {include:{regraRepasse:true,salon:{select:{timeZone:true}}}},
    },
    orderBy: {
      saldoAPagar: 'desc',
    },
  })

  const itens = saldos.map((s) => ({
    regraRepasse:s.profissional.regraRepasse??null,
    proximoVencimento:s.profissional.regraRepasse?proximoVencimentoRepasse(s.profissional.regraRepasse,s.profissional.salon?.timeZone??null)?.quando??null:null,
    profissionalId: s.profissional.id,
    nome: s.profissional.nome,
    tipoVinculo: s.profissional.tipoVinculo,
    geraFinanceiro: s.profissional.geraFinanceiro,
    saldoAPagar: Math.round(s.saldoAPagar * 100) / 100,
  }))

  // Total geral a pagar
  const totalGeral = itens.reduce((acc, i) => acc + i.saldoAPagar, 0)

  return ({
    profissionais: itens,
    totalGeral: Math.round(totalGeral * 100) / 100,
  })

  }

  async profissional(ctx: FinancialContext) {
  await this.assertCurrentActor(this.client,ctx)
  const profissionalId = ctx.profissionalId
  const salonId = ctx.salonId

  if (!profissionalId) {
    throw new ForbiddenError('Acesso restrito a profissionais')
  }

  const profissional = await this.client.profissional.findFirst({
    where: { id: profissionalId, salonId, ativo: true },
    select: {
      apelido:true,especialidade:true,chavePix:true,escalas:{where:{salonId},select:{diaSemana:true,abreMin:true,fechaMin:true}},
      id: true,
      nome: true,
      tipoVinculo: true,
      geraFinanceiro: true,
      aluguelMensal: true,
      ativo: true,
    },
  })

  if (!profissional) {
    throw new NotFoundError('Profissional inativa ou nao encontrada')
  }

  const hoje = new Date().toISOString().slice(0, 10)
  const inicioHoje = parseLocalDateOnly(hoje)
  const fimHoje = new Date(inicioHoje.getTime() + 86_400_000)

  const salao = await this.client.salon.findUnique({
    where: { id: salonId },
    select: { nome: true, slug: true, horaAbertura: true, horaFechamento: true,horariosFuncionamento:{where:{salonId},select:{diaSemana:true,abreMin:true,fechaMin:true}} },
  })
  if (!salao) {
    throw new NotFoundError('Salao nao encontrado')
  }

  const [agendamentosHoje, totalAtendidos, saldoInfo] = await Promise.all([
    this.client.agendamento.count({
      where: {
        profissionalId,
        salonId,
        dataHora: { gte: inicioHoje, lt: fimHoje },
        status: { notIn: [AGENDAMENTO_STATUS.CANCELADO, ...STATUS_NAO_COMPARECEU_COMPATIVEIS] },
      },
    }),
    this.client.agendamento.count({
      where: { profissionalId, salonId, status: AGENDAMENTO_STATUS.FINALIZADO },
    }),
    this.client.saldoProfissional.findUnique({
      where: { profissionalId: profissionalId!, salonId },
      select: { saldoAPagar: true },
    }),
  ])

  // BR-PRO-004: mesmo critério de /api/profissional/servicos (habilitados e ativos), para Perfil e tela não divergirem.
  const servicosHabilitados = await this.client.profissionalServico.findMany({
    where: { salonId, profissionalId: profissionalId!, servico: { salonId, ativo: true } },
    select: { servico: { select: { id: true, nome: true, precoBase: true, duracaoMinutos: true } } },
  })

  const linkPessoal=profissional.apelido?`/${salao.slug}/${profissional.apelido}`:`/${salao.slug}/agendar?profissional=${profissional.id}`
  const escala=escalaEfetiva(profissional.escalas??[],salao.horariosFuncionamento??[],salao)
  return ({
    linkPessoal,especialidade:profissional.especialidade??null,escala,
    profissional:{...profissional,linkPessoal,especialidade:profissional.especialidade??null,escala},
    salao,
    resumo: {
      agendamentosHoje,
      totalAtendidos,
      saldoAPagar: saldoInfo?.saldoAPagar || 0,
      servicosVinculados: servicosHabilitados.map(s => s.servico).sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR')),
    },
  })

  }

  async closingContext(ctx: FinancialContext, id: string) {
    await this.assertCurrentActor(this.client,ctx)
    const appointment = await this.client.agendamento.findFirst({
      where: {
        id,
        salonId: ctx.salonId,
        cliente: { salonId: ctx.salonId },
        profissional: { salonId: ctx.salonId },
        servico: { salonId: ctx.salonId },
        adicionais: { every: { adicional: { salonId: ctx.salonId } } },
        ...(ctx.role === 'profissional' ? { profissionalId: ctx.profissionalId! } : {}),
      },
      select: {
        id: true,
        status: true,
        cliente: { select: { nome: true } },
        servico: { select: { id: true, nome: true, precoBase: true } },
        adicionais: { select: { adicional: { select: { id: true, nome: true, preco: true } } } },
      },
    })
    if (!appointment) throw new NotFoundError('Agendamento nao encontrado')
    const additions = appointment.adicionais.map(item => item.adicional.nome)
    const estimate = appointment.servico.precoBase + appointment.adicionais.reduce((sum, item) => sum + item.adicional.preco, 0)
    return {
      id: appointment.id,
      client: appointment.cliente.nome,
      service: appointment.servico.nome,
      serviceId: appointment.servico.id,
      price: Math.round(estimate * 100) / 100,
      additions,
      itens: [{ id: appointment.servico.id, nome: appointment.servico.nome, tipo: 'servico' as const, valor: appointment.servico.precoBase }, ...appointment.adicionais.map(item => ({ id: item.adicional.id, nome: item.adicional.nome, tipo: 'adicional' as const, valor: item.adicional.preco }))],
      status: appointment.status,
    }
  }

  async historico(ctx: FinancialContext, query: FinancialQuery) {
  await this.assertCurrentActor(this.client,ctx)
  const salonId = ctx.salonId
  const zone = await this.salonTimeZone(salonId)
  const { start: inicio, end: fim, period } = getFinancialHistoryWindow(query, new Date(), zone)

  const agendamentos = await this.client.agendamento.findMany({
    where: {
      salonId,
      status: 'finalizado',
      dataHora: { gte: inicio, lt: fim },
      profissional: {
        OR: [
          { tipoVinculo: { not: 'sublocada' } },
          { aluguelMensal: 0 },
        ],
      },
    },
    include: {
      cliente: true,
      profissional: true,
      servico: true,
      adicionais: { include: { adicional: true } },
      pagamentos: { take: 1 },
    },
    orderBy: { dataHora: 'desc' },
  })

  const formatHora = (d: Date) =>
    d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone:'UTC' })
  const formatDate = (d: Date) =>
    d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', timeZone:'UTC' })

  const itens = agendamentos.map((a) => {
    const pg = a.pagamentos[0]
    const adicionaisNomes = a.adicionais.map((ad) => ad.adicional.nome)
    const servicoCompleto = a.servico.nome +
      (adicionaisNomes.length > 0 ? ` + ${adicionaisNomes.join(', ')}` : '')

    return {
      id: a.id,
      data: formatDate(new Date(a.dataHora)),
      horario: formatHora(new Date(a.dataHora)),
      cliente: a.cliente.nome,
      profissional: a.profissional.nome,
      servico: servicoCompleto,
      valor: pg?.valorTotal ?? 0,
      formaPagamento: pg?.formaPagamento ?? '',
      formaLabel: {
        dinheiro: 'Dinheiro',
        pix: 'PIX',
        debito: 'Debito',
        credito_vista: 'Credito',
        credito_parcelado: 'Parcelado',
      }[pg?.formaPagamento ?? ''] ?? pg?.formaPagamento ?? '',
    }
  })

  // Agrupamento diario para resumo rapido
  const porDia: Record<string, number> = {}
  for (const a of agendamentos) {
    const dia = formatDate(new Date(a.dataHora))
    const pg = a.pagamentos[0]
    porDia[dia] = (porDia[dia] || 0) + (pg?.valorTotal ?? 0)
  }
  const resumoDiario = Object.entries(porDia).map(([dia, total]) => ({
    dia,
    total: Math.round(total * 100) / 100,
  }))

  const series = buildFinancialSeries(inicio, fim, agendamentos.map((a) => ({
    date: new Date(a.dataHora).toISOString().slice(0, 10),
    total: a.pagamentos[0]?.valorTotal ?? 0,
  })))

  return ({
    itens,
    resumoDiario,
    total: Math.round(agendamentos.reduce((acc, a) => acc + (a.pagamentos[0]?.valorTotal ?? 0), 0) * 100) / 100,
    quantidade: itens.length,
    unit: 'BRL' as const,
    series,
    period,
  })

  }

  async resumo(ctx: FinancialContext, query: FinancialQuery) {
  await this.assertCurrentActor(this.client,ctx)
  const salonId = ctx.salonId
  const zone = await this.salonTimeZone(salonId)
  const today = instantToCivilDate(toInstant(new Date()), zone)
  const date = query.data ?? today
  getDayBoundsUTC(date) // Validate civil input using the existing HTTP error contract.
  const day = civilDayBounds(toCivilDate(date), zone)
  const month = getMonthBoundsUTC(Number(query.ano ?? today.slice(0, 4)), Number(query.mes ?? today.slice(5, 7)))
  const hoje = day.start, amanha = day.end

  // Busca pagamentos de atendimentos finalizados hoje
  // com profissionais que geram financeiro (exclui sublocadas)
  const pagamentos = await this.client.pagamento.findMany({
    where: {
      dataPagamento: { gte: hoje, lt: amanha },
      agendamento: {
        salonId,
        status: 'finalizado',
        profissional: { geraFinanceiro: true },
      },
    },
    include: {
      agendamento: {
        include: {
          profissional: true,
        },
      },
    },
  })

  // Calcula faturamento bruto e lucro do salao (Fatia A)
  let faturamentoBruto = 0
  let lucroSalao = 0

  for (const pg of pagamentos) {
    faturamentoBruto += pg.valorServicos
  }

  // Comissoes apenas dos agendamentos pagos hoje (evita pegar comissoes de ontem)
  const agendamentoIdsHoje = pagamentos.map((pg) => pg.agendamentoId)
  const comissoes = agendamentoIdsHoje.length > 0
    ? await this.client.comissao.findMany({
        where: { agendamentoId: { in: agendamentoIdsHoje } },
        include: {
          beneficiarios: true,
          agendamento: { include: { profissional: true } },
        },
      })
    : []

  let totalComissaoProfissional = 0
  for (const c of comissoes) {
    const prof = c.agendamento.profissional
    if (prof && prof.geraFinanceiro) {
      for (const b of c.beneficiarios) {
        if (b.tipo === 'produto' || b.tipo === 'execucao') {
          totalComissaoProfissional += b.valor
        }
      }
    }
  }

  lucroSalao = faturamentoBruto - totalComissaoProfissional

  // Agrupa por forma de pagamento
  const porForma: Record<string, number> = {}
  for (const pg of pagamentos) {
    const forma = pg.formaPagamento as string
    porForma[forma] = (porForma[forma] || 0) + pg.valorTotal
  }

  const formaLabel: Record<string, string> = {
    dinheiro: 'Dinheiro',
    pix: 'PIX',
    debito: 'Debito',
    credito_vista: 'Credito a Vista',
    credito_parcelado: 'Credito Parcelado',
  }

  const formas = Object.entries(porForma).map(([forma, valor]) => ({
    forma: formaLabel[forma] || forma,
    valor: Math.round(valor * 100) / 100,
  }))

  // Busca profissionais sublocadas
  const profAluguel = await this.client.profissional.findMany({
    where: { salonId, tipoVinculo: 'sublocada', ativo: true, aluguelMensal: { gt: 0 } },
    select: { aluguelMensal: true },
  })
  const aluguelMensalTotal = Math.round(profAluguel.reduce((sum, p) => sum + p.aluguelMensal, 0) * 100) / 100
  const aluguelDiario = profAluguel.length > 0 ? Math.round((aluguelMensalTotal / 30) * 100) / 100 : 0

  const monthly = await this.client.pagamento.findMany({where:{agendamento:{salonId,status:'finalizado',dataHora:{gte:month.start,lt:month.end},profissional:{geraFinanceiro:true}}}})
  return ({
    period: { fromInclusive: hoje.toISOString(), toExclusive: amanha.toISOString(), basis: 'settlement-instant' as const, timeZone: zone },
    mes: { faturamentoBruto: roundMoney(monthly.reduce((sum,p)=>sum+p.valorServicos,0)), quantidadeAtendimentos:monthly.length,
      period: { fromInclusive: month.start.toISOString().slice(0,10), toExclusive: month.end.toISOString().slice(0,10), basis: 'appointment-civil' as const, timeZone: zone } },
    faturamentoBruto: Math.round(faturamentoBruto * 100) / 100,
    totalComissaoProfissional: Math.round(totalComissaoProfissional * 100) / 100,
    lucroSalao: Math.round(lucroSalao * 100) / 100,
    quantidadeAtendimentos: pagamentos.length,
    formas,
    aluguelMensal: aluguelMensalTotal,
    aluguelDiario,
    profissionaisAluguel: profAluguel.length,
  })

  }

  async movimentos(ctx: FinancialContext, query: FinancialMovementsQuery): Promise<FinancialMovementsResult> {
    await this.assertCurrentActor(this.client, ctx)
    const normalized = parseMovementsQuery(query)
    const where: Prisma.LedgerWhereInput = {
      salonId: ctx.salonId,
      ...(query.profissionalId ? {profissionalId:query.profissionalId} : {}),
      ...((normalized.from || normalized.to)
        ? {
            createdAt: {
              ...(normalized.from ? { gte: normalized.from } : {}),
              ...(normalized.to ? { lte: normalized.to } : {}),
            },
          }
        : {}),
      ...(normalized.cursor
        ? {
            OR: [
              { createdAt: { lt: new Date(normalized.cursor.createdAtIso) } },
              {
                createdAt: new Date(normalized.cursor.createdAtIso),
                id: { lt: normalized.cursor.id },
              },
            ],
          }
        : {}),
    }

    const rows = await this.client.ledger.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: normalized.limit + 1,
      include: {
        estorno: { select: { id: true } },
      },
    })

    const hasMore = rows.length > normalized.limit
    const pageRows = hasMore ? rows.slice(0, normalized.limit) : rows
    const profIds = Array.from(
      new Set(pageRows.map((row) => row.profissionalId).filter((id): id is string => Boolean(id))),
    )
    const balancesByProf = new Map<string, number>()

    if (profIds.length > 0) {
      const saldos = await this.client.saldoProfissional.findMany({
        where: { salonId: ctx.salonId, profissionalId: { in: profIds } },
        select: { profissionalId: true, saldoAPagar: true },
      })
      for (const s of saldos) {
        balancesByProf.set(s.profissionalId, roundMoney(s.saldoAPagar))
      }
    }

    const items = pageRows.map((row) => {
      const reversed = Boolean(row.estorno)
      const currentProfessionalBalance = row.profissionalId
        ? (balancesByProf.get(row.profissionalId) ?? 0)
        : null
      const canReverse = canReverseMovement({
        tipoMovimento: row.tipoMovimento,
        valor: row.valor,
        profissionalId: row.profissionalId ?? null,
        estornoDeId: row.estornoDeId ?? null,
        hasReversal: reversed,
        currentProfessionalBalance,
      })

      return {
        id: row.id,
        kind: row.tipoMovimento,
        amount: roundMoney(row.valor),
        occurredAt: row.createdAt.toISOString(),
        profissionalId: row.profissionalId ?? null,
        agendamentoId: row.agendamentoId ?? null,
        estornoDeId: row.estornoDeId ?? null,
        reversed,
        canReverse,
        description: row.descricao,
      }
    })

    const last = pageRows[pageRows.length - 1]
    const nextCursor =
      hasMore && last
        ? encodeMovementsCursor({ createdAtIso: last.createdAt.toISOString(), id: last.id })
        : null

    return { unit: 'BRL', items, nextCursor }
  }
}
