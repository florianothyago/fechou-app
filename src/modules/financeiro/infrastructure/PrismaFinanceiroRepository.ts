import { createHash } from 'node:crypto'
import { AGENDAMENTO_STATUS,STATUS_NAO_COMPARECEU_COMPATIVEIS } from '@/lib/agendamento-status'
import { db } from '@/lib/db'
import { getDayBoundsUTC,getMonthBoundsUTC,parseLocalDateOnly } from '@/shared/civil-time/agenda-time'
import { ConflictError,ForbiddenError,NotFoundError,ValidationError } from '@/shared/errors/domain-errors'
import { executeOperation } from '@/shared/events/transactional-outbox'
import { Prisma,type PrismaClient } from '@prisma/client'
import { z } from 'zod'
import type { FinancialMovementsResult } from '../application/ports/FinanceiroResults'
import type { CloseInput,ClosePreview,ClosePreviewInput,FinancialContext,FinancialMovementsQuery,FinancialQuery,IFinanceiroRepository } from '../application/ports/IFinanceiroRepository'
import { fecharAtendimento as calculate } from '../domain/comissao/ComissionEngine'
import type { ItemComanda } from '../domain/comissao/types'
import { applyTipAndAssistant,buildPreviewDigestInput,canReverseMovement,encodeMovementsCursor,financialSnapshot,nonnegativeMoney,parseMovementsQuery,roundMoney,validateExpectedPreviewVersion,type PreviewDigestSnapshot } from '../domain/FinancialPolicy'
import { buildFinancialSeries, getFinancialHistoryWindow } from '../domain/historico/financial-series'
import { assertActiveIdentity } from '@/modules/identidade'
import type { ActiveIdentitySnapshot } from '@/modules/identidade'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'


const closeResultSchema = z.object({agendamentoId:z.string(),status:z.string(),valorTotal:z.number(),valorCheio:z.number(),descontoAplicado:z.number(),gorjeta:z.number(),formaPagamento:z.string(),reguaUsada:z.string(),comissao:z.object({fatiaA:z.number(),fatiaB:z.number(),fatiaC:z.number(),totalProfissional:z.number(),lucroSalao:z.number()})})
const paymentResultSchema = z.object({profissional:z.string(),valorRepasse:z.number(),saldoRestante:z.number()})
const entryResultSchema = z.object({id:z.string(),valor:z.number()})
const cashClosingResultSchema = z.object({id:z.string(),data:z.string(),totalCentavos:z.number()})
export class PrismaFinanceiroRepository implements IFinanceiroRepository {
  constructor(private readonly client: PrismaClient = db) {}
  private async assertCurrentActor(client: PrismaClient | Prisma.TransactionClient, ctx: FinancialContext) {
    const user = await client.usuario.findUnique({
      where: { id: ctx.userId, salonId: ctx.salonId },
      select: { id: true, salonId: true, profissionalId: true, profissional: { select: { salonId: true, ativo: true } } },
    })
    const snapshot: ActiveIdentitySnapshot | null = user ? {
      userId: user.id,
      salonId: user.salonId,
      profissionalId: user.profissionalId ?? null,
      professionalSalonId: user.profissional?.salonId ?? null,
      professionalActive: user.profissional?.ativo ?? null,
    } : null
    assertActiveIdentity(ctx, snapshot)
  }
  private command(ctx: FinancialContext, scope: string, id: string, input: Prisma.InputJsonValue) { return { salonId: ctx.salonId, actorId: `user:${ctx.userId}`, operationScope: scope, operationId: id, input } }
  private async owned(tx: Prisma.TransactionClient, ctx: FinancialContext, id: string) {
    const a = await tx.agendamento.findFirst({ where: { id, salonId: ctx.salonId }, include: { profissional: true, cliente: true, servico: true, adicionais: { include: { adicional: true } } } })
    if (!a) throw new NotFoundError('Agendamento nao encontrado')
    if (ctx.role === 'profissional' && a.profissionalId !== ctx.profissionalId) throw new ForbiddenError('Acesso negado: profissional so pode fechar comanda propria')
    if ([a.profissional, a.cliente, a.servico].some(row => row.salonId !== ctx.salonId)) throw new ForbiddenError('Relacionamento fora do salão')
    return a
  }
  private async computeClosingPlan(tx: Prisma.TransactionClient, ctx: FinancialContext, input: ClosePreviewInput) {
    const a = await this.owned(tx, ctx, input.agendamentoId)
    if (a.status !== 'agendado' && a.status !== 'em_atendimento') throw new ValidationError(`Agendamento ja esta ${a.status}`)
    const sublet = a.profissional.tipoVinculo === 'sublocada'
    const rules = await tx.reguaComissao.findMany({ where: { servicoId: a.servicoId, servico: { salonId: ctx.salonId }, ...(input.reguaNome ? { nome: input.reguaNome } : {}) }, orderBy: { nome: 'asc' } })
    if (!sublet && !rules.length) throw new ValidationError('Nenhuma regua de comissao encontrada para este servico')
    const rule = rules[0] ?? { id: 'sublocada', nome: 'sublocada', percentualA: 0, percentualB: 0, percentualC: 0 }
    const principal = input.valorCobrado === undefined ? a.servico.precoBase : Math.min(a.servico.precoBase, nonnegativeMoney(input.valorCobrado))
    const items: ItemComanda[] = [{ tipo: 'principal', servico: { ...a.servico, reguas: rules }, reguaAplicada: rule, executanteId: a.profissionalId, fornecedorId: input.fornecedorPrincipalId ?? null, valorFinal: principal, sublocada: sublet }]
    const extraSnapshots: Array<PreviewDigestSnapshot['adicionais'][number]> = []
    for (const extra of a.adicionais) {
      if (extra.adicional.salonId !== ctx.salonId) throw new ForbiddenError('Adicional fora do salão')
      const reguas = await tx.reguaComissaoAdicional.findMany({ where: { adicionalId: extra.adicionalId, adicional: { salonId: ctx.salonId } }, orderBy: { nome: 'asc' } })
      if (!sublet && extra.adicional.modoComissao === 'proprio' && !reguas.length) throw new ValidationError('Adicional sem régua própria')
      const reguaPropria = reguas[0] ?? null
      items.push({ tipo: 'adicional', adicional: { ...extra.adicional, modoComissao: extra.adicional.modoComissao as 'herda'|'proprio'|'fixo', reguas }, reguaPrincipal: rule, reguaPropria, executanteId: extra.profissionalId, fornecedorId: extra.fornecedorId, sublocada: sublet })
      extraSnapshots.push({
        adicionalId: extra.adicionalId,
        preco: extra.adicional.preco,
        modoComissao: extra.adicional.modoComissao,
        valorFixo: extra.adicional.valorFixo,
        executanteId: extra.profissionalId,
        fornecedorId: extra.fornecedorId ?? null,
        reguaPropria: reguaPropria ? { id: reguaPropria.id, nome: reguaPropria.nome, percentualA: reguaPropria.percentualA, percentualB: reguaPropria.percentualB, percentualC: reguaPropria.percentualC } : null,
      })
    }
    const beneficiaries = new Set([a.profissionalId, ...a.adicionais.flatMap(e => [e.profissionalId, e.fornecedorId]), input.fornecedorPrincipalId, input.assistenteId].filter((v): v is string => !!v))
    for (const profId of beneficiaries) if (!await tx.profissional.findFirst({ where: { id: profId, salonId: ctx.salonId, ativo: true } })) throw new NotFoundError('Beneficiário inativo ou de outro salão')
    const gorjeta = nonnegativeMoney(input.valorGorjeta ?? 0)
    const taxaAssistente = nonnegativeMoney(input.taxaAssistente ?? 0)
    const calculated = calculate(items)
    const credits = applyTipAndAssistant(sublet ? (a.profissional.geraFinanceiro ? { [a.profissionalId]: calculated.totalFaturamento } : {}) : calculated.totalProfissionais, a.profissionalId, gorjeta, input.assistenteId, taxaAssistente)
    const digestSource = buildPreviewDigestInput({
      agendamentoId: a.id,
      profissionalId: a.profissionalId,
      profissionalTipoVinculo: a.profissional.tipoVinculo,
      profissionalGeraFinanceiro: a.profissional.geraFinanceiro,
      servicoId: a.servicoId,
      servicoPrecoBase: a.servico.precoBase,
      reguaAplicada: { id: rule.id, nome: rule.nome, percentualA: rule.percentualA, percentualB: rule.percentualB, percentualC: rule.percentualC },
      valorPrincipalCobrado: principal,
      valorGorjeta: gorjeta,
      fornecedorPrincipalId: input.fornecedorPrincipalId ?? null,
      assistenteId: input.assistenteId ?? null,
      taxaAssistente,
      adicionais: extraSnapshots,
    })
    const previewVersion = `pv1_${createHash('sha256').update(digestSource).digest('hex')}`
    return { a, sublet, rule, principal, calculated, gorjeta, credits, previewVersion }
  }
  async previaFechamento(ctx: FinancialContext, input: ClosePreviewInput): Promise<ClosePreview> {
    return withSerializableTx(this.client, async tx => {
      await this.assertCurrentActor(tx, ctx)
      const { a, sublet, principal, calculated, gorjeta, credits, previewVersion } = await this.computeClosingPlan(tx, ctx, input)
      const profissionais = Object.entries(credits)
        .filter(([, valor]) => valor > 0)
        .sort(([idA], [idB]) => idA.localeCompare(idB))
        .map(([profissionalId, valor]) => ({ profissionalId, valor: roundMoney(valor) }))
      return {
        agendamentoId: a.id,
        unit: 'BRL',
        valorServicos: roundMoney(calculated.totalFaturamento),
        valorGorjeta: roundMoney(gorjeta),
        valorTotal: roundMoney(calculated.totalFaturamento + gorjeta),
        descontoAplicado: roundMoney(a.servico.precoBase - principal),
        distribuicao: {
          salao: sublet ? 0 : roundMoney(calculated.totalSalao),
          profissionais,
        },
        previewVersion,
      }
    })
  }
  async fechar(ctx: FinancialContext, input: CloseInput, id: string) {
    const { agendamentoId, formaPagamento, expectedPreviewVersion, ...commandPayload } = input
    const validatedVersion = validateExpectedPreviewVersion(expectedPreviewVersion)
    const value = await executeOperation(this.client, this.command(ctx,`fechar:${agendamentoId}`,id, { agendamentoId, formaPagamento, ...commandPayload } as unknown as Prisma.InputJsonValue), async tx => { await this.assertCurrentActor(tx,ctx); await this.owned(tx,ctx,agendamentoId) }, async tx => {
      const { a, sublet, rule, principal, calculated, gorjeta, credits, previewVersion } = await this.computeClosingPlan(tx, ctx, { agendamentoId, formaPagamento, ...commandPayload })
      if (validatedVersion !== undefined && validatedVersion !== previewVersion) {
        throw new ConflictError('Prévia de fechamento superada por alteração nos dados ou parâmetros', 'PREVIEW_SUPERADA')
      }
      const updated = await tx.agendamento.updateMany({ where: { id: agendamentoId, salonId: ctx.salonId, status: a.status }, data: { status: 'finalizado' } })
      if (!updated.count) throw new ConflictError('Agendamento ja esta finalizado')
      await tx.pagamento.create({ data: { agendamentoId, formaPagamento, valorTotal: calculated.totalFaturamento + gorjeta, valorServicos: calculated.totalFaturamento, valorGorjeta: gorjeta, dataPagamento: new Date() } })
      for (const c of sublet ? [] : calculated.comissoes) {
        const record = await tx.comissao.create({ data: { agendamentoId, itemTipo:c.itemTipo, itemId:c.itemId, reguaNome:c.reguaNome, valorItem:c.valorItem } })
        await tx.comissaoBeneficiario.createMany({ data:c.beneficiarios.filter(b => b.valor > 0).map(b => ({ ...b, comissaoId:record.id })) })
      }
      for (const [profId, amount] of Object.entries(credits)) if (amount > 0) {
        const existing = await tx.saldoProfissional.findFirst({ where: { profissionalId:profId, salonId:ctx.salonId } })
        if (existing) await tx.saldoProfissional.update({ where: { id:existing.id, salonId:ctx.salonId }, data: { saldoAPagar: { increment: amount } } })
        else await tx.saldoProfissional.create({ data:{ profissionalId:profId, salonId:ctx.salonId, saldoAPagar:amount } })
        await tx.ledger.create({ data:{ salonId:ctx.salonId, agendamentoId, tipoMovimento:'comissao_profissional', profissionalId:profId, descricao:'Crédito de comissão e gorjeta', valor:-amount } })
      }
      await tx.ledger.create({ data:{ salonId:ctx.salonId, agendamentoId, tipoMovimento:sublet ? 'receita_sublocada':'receita', descricao:'Fechamento de atendimento', valor:calculated.totalFaturamento + gorjeta } })
      const primary = calculated.comissoes[0]
      const byType = (type: string) => primary?.beneficiarios.filter(b => b.tipo === type).reduce((sum,b) => sum+b.valor,0) ?? 0
      const result = { agendamentoId, status:'finalizado', valorTotal:roundMoney(calculated.totalFaturamento+gorjeta), valorCheio:a.servico.precoBase+a.adicionais.reduce((sum,e)=>sum+e.adicional.preco,0), descontoAplicado:roundMoney(a.servico.precoBase-principal), gorjeta, formaPagamento, reguaUsada:rule.nome, comissao:{ fatiaA:byType('salao'), fatiaB:byType('produto'), fatiaC:byType('execucao'), totalProfissional:roundMoney(Object.values(credits).reduce((sum,v)=>sum+v,0)), lucroSalao:sublet ? 0 : calculated.totalSalao } }
      return { result:financialSnapshot(result,'cents'), events:[{ eventType:'atendimento.concluido', schemaVersion:1, salonId:ctx.salonId, aggregateType:'Agendamento', aggregateId:a.id, occurredAt:new Date(), payload:{ salonId:ctx.salonId, agendamentoId:a.id, clienteId:a.clienteId, profissionalId:a.profissionalId, valorTotal:Math.round((calculated.totalFaturamento+gorjeta)*100), valorGorjeta:Math.round(gorjeta*100), formaPagamento } }] }
    })
    return closeResultSchema.parse(financialSnapshot(value,'reais'))
  }
  async pagar(ctx: FinancialContext, input: { profissionalId: string; valor:number }, id: string) {
    const result = await executeOperation(this.client,this.command(ctx,`pagar:${input.profissionalId}`,id,input), async tx => {
      await this.assertCurrentActor(tx,ctx)
      if (!await tx.profissional.findFirst({ where:{ id:input.profissionalId, salonId:ctx.salonId, ativo:true } })) throw new NotFoundError('Profissional nao encontrada')
    }, async tx => {
      const saldo = await tx.saldoProfissional.findFirst({ where:{ profissionalId:input.profissionalId, salonId:ctx.salonId }, include:{ profissional:true } })
      if (!saldo) throw new NotFoundError('Saldo nao encontrado')
      const amount = nonnegativeMoney(input.valor)
      if (amount > saldo.saldoAPagar) throw new ValidationError('Valor excede o saldo disponivel')
      const updated = await tx.saldoProfissional.updateMany({ where:{ profissionalId:input.profissionalId, salonId:ctx.salonId, saldoAPagar:{ gte:amount } }, data:{ saldoAPagar:{ decrement:amount } } })
      if (!updated.count) throw new ValidationError('Saldo insuficiente para realizar o repasse')
      await tx.ledger.create({ data:{ salonId:ctx.salonId, agendamentoId:null, tipoMovimento:'pagamento_profissional', descricao:`Repasse: ${saldo.profissional.nome}`, valor:-amount, profissionalId:input.profissionalId } })
      return { result:financialSnapshot({ profissional:saldo.profissional.nome, valorRepasse:amount, saldoRestante:roundMoney(saldo.saldoAPagar-amount) },'cents'), events:[] }
    }); return paymentResultSchema.parse(financialSnapshot(result,'reais'))
  }
  async estornar(ctx: FinancialContext, originalId:string, operationId:string) {
    const command=this.command(ctx,`estornar:${originalId}`,operationId,{ originalId })
    const result=await executeOperation(this.client,command,async tx=>{ await this.assertCurrentActor(tx,ctx); if(!await tx.ledger.findFirst({where:{id:originalId,salonId:ctx.salonId}})) throw new NotFoundError('Transação não encontrada') },async tx=>{
      const original=await tx.ledger.findFirstOrThrow({where:{id:originalId,salonId:ctx.salonId}})
      if(original.estornoDeId || await tx.ledger.findFirst({where:{estornoDeId:originalId,salonId:ctx.salonId}})) throw new ConflictError('Transação já estornada ou é estorno')
      if(original.profissionalId){
        const delta=original.tipoMovimento==='pagamento_profissional' ? -original.valor : original.valor
        const updated=await tx.saldoProfissional.updateMany({where:{salonId:ctx.salonId,profissionalId:original.profissionalId,...(delta<0?{saldoAPagar:{gte:-delta}}:{})},data:{saldoAPagar:{increment:delta}}})
        if(!updated.count)throw new ValidationError('Saldo insuficiente para estorno')
      }
      const entry=await tx.ledger.create({data:{salonId:ctx.salonId,agendamentoId:original.agendamentoId,profissionalId:original.profissionalId,tipoMovimento:'estorno',descricao:`Estorno: ${original.descricao}`,valor:-original.valor,estornoDeId:originalId}})
      return {result:{id:entry.id,valor:Math.round(entry.valor*100)},events:[]}
    });return entryResultSchema.parse(financialSnapshot(result,'reais'))
  }
  async despesa(ctx:FinancialContext,input:{valor:number;descricao:string},id:string){
    const result=await executeOperation(this.client,this.command(ctx,'despesa',id,input),async tx=>{ await this.assertCurrentActor(tx,ctx) },async tx=>{
      const e=await tx.ledger.create({data:{salonId:ctx.salonId,tipoMovimento:'despesa',descricao:input.descricao.trim(),valor:-nonnegativeMoney(input.valor)}})
      return {result:{id:e.id,valor:Math.round(e.valor*100)},events:[]}
    });return entryResultSchema.parse(financialSnapshot(result,'reais'))
  }
  async fecharCaixa(ctx:FinancialContext,date:string,id:string){
    const {start,end}=getDayBoundsUTC(date)
    const result = await executeOperation(this.client,this.command(ctx,`caixa:${date}`,id,{date}),async tx=>{ await this.assertCurrentActor(tx,ctx) },async tx=>{
      const rows=await tx.ledger.findMany({where:{salonId:ctx.salonId,createdAt:{gte:start,lt:end}}})
      const total=Math.round(rows.reduce((sum,row)=>sum+row.valor,0)*100)
      const caixa=await tx.fechamentoCaixa.create({data:{salonId:ctx.salonId,data:start,totalCentavos:total}})
      return {result:{id:caixa.id,data:date,totalCentavos:total},events:[]}
    })
    return cashClosingResultSchema.parse(result)
  }
  async saldos(ctx: FinancialContext) {
  await this.assertCurrentActor(this.client,ctx)
  const salonId = ctx.salonId
  const saldos = await this.client.saldoProfissional.findMany({
    where: { salonId },
    include: {
      profissional: true,
    },
    orderBy: {
      saldoAPagar: 'desc',
    },
  })

  const itens = saldos.map((s) => ({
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
    select: { nome: true, slug: true, horaAbertura: true, horaFechamento: true },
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

  // Servicos que este profissional ja executou
  const servicosExecutados = await this.client.agendamento.findMany({
    where: { profissionalId, salonId, status: AGENDAMENTO_STATUS.FINALIZADO },
    distinct: ['servicoId'],
    select: { servico: { select: { id: true, nome: true, precoBase: true, duracaoMinutos: true } } },
  })

  return ({
    profissional,
    salao,
    resumo: {
      agendamentosHoje,
      totalAtendidos,
      saldoAPagar: saldoInfo?.saldoAPagar || 0,
      servicosVinculados: servicosExecutados.map(s => s.servico),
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
        adicionais: { select: { adicional: { select: { nome: true, preco: true } } } },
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
      status: appointment.status,
    }
  }

  async historico(ctx: FinancialContext, query: FinancialQuery) {
  await this.assertCurrentActor(this.client,ctx)
  const salonId = ctx.salonId
  const { start: inicio, end: fim, period } = getFinancialHistoryWindow(query, new Date())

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
  const now = new Date(); const day=getDayBoundsUTC(query.data ?? now.toISOString().slice(0,10)); const month=getMonthBoundsUTC(Number(query.ano ?? now.getUTCFullYear()), Number(query.mes ?? now.getUTCMonth()+1)); const hoje=day.start, amanha=day.end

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

  const monthly = await this.client.pagamento.findMany({where:{dataPagamento:{gte:month.start,lt:month.end},agendamento:{salonId,status:'finalizado',profissional:{geraFinanceiro:true}}}})
  return ({
    mes: { faturamentoBruto: roundMoney(monthly.reduce((sum,p)=>sum+p.valorServicos,0)), quantidadeAtendimentos:monthly.length },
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
