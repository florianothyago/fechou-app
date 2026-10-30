import { createHash } from 'node:crypto'
import { projectClosingPreview, projectClosingReceipt } from './ClosingProjection'
import { assertActiveIdentity } from '@/modules/identidade'
import type { Clock, DomainEventDraft, DurableCommand } from '@/shared/application/ports/IDurableOperation'
import { getDayBoundsUTC } from '@/shared/civil-time/agenda-time'
import { civilDayBounds, toCivilDate, toIanaTimeZone } from '@/shared/civil-time'
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '@/shared/errors/domain-errors'
import { requireRole } from '@/shared/http/tenant-context'
import { fecharAtendimento as calculate } from '../../domain/comissao/ComissionEngine'
import type { ItemComanda } from '../../domain/comissao/types'
import {
  applyTipAndAssistant,
  buildPreviewDigestInput,
  cashClosingReceiptCodec,
  closeReceiptCodec,
  entryReceiptCodec,
  nonnegativeMoney,
  parseMovementsQuery,
  paymentReceiptCodec,
  roundMoney,
  validateExpectedPreviewVersion,
  type PreviewDigestSnapshot,
} from '../../domain/FinancialPolicy'
import type { ClosingSnapshot, FinanceiroTx, IFinanceiroCommandsFactory } from '../ports/FinanceiroTx'
import type {
  CashClosingResult,
  CloseInput,
  ClosePreview,
  ClosePreviewInput,
  CloseResult,
  EntryResult,
  FinancialContext,
  FinancialMovementsQuery,
  FinancialQuery,
  IFinanceiroRepository,
  PaymentResult,
} from '../ports/IFinanceiroRepository'

const systemClock: Clock = {
  now: () => new Date(),
}

function buildCommand(
  ctx: FinancialContext,
  scope: string,
  operationId: string,
  input: Record<string, unknown>,
): DurableCommand {
  const cleanInput: Record<string, null | boolean | number | string> = {}
  for (const [k, v] of Object.entries(input)) {
    if (v !== undefined) {
      cleanInput[k] = v as null | boolean | number | string
    }
  }
  return {
    salonId: ctx.salonId,
    actorId: `user:${ctx.userId}`,
    operationScope: scope,
    operationId,
    input: cleanInput,
  }
}

async function assertCurrentActor(tx: FinanceiroTx, ctx: FinancialContext): Promise<void> {
  const snapshot = await tx.activeIdentity(ctx.userId)
  assertActiveIdentity(ctx, snapshot)
}

function assertOwnedClosing(ctx: FinancialContext, a: ClosingSnapshot | null): ClosingSnapshot {
  if (!a) throw new NotFoundError('Agendamento nao encontrado')
  if (ctx.role === 'profissional' && a.profissional.id !== ctx.profissionalId) {
    throw new ForbiddenError('Acesso negado: profissional so pode fechar comanda propria')
  }
  if ([a.profissional, a.cliente, a.servico].some(row => row.salonId !== ctx.salonId)) {
    throw new ForbiddenError('Relacionamento fora do salão')
  }
  return a
}

export async function computeClosingPlanOnTx(
  tx: FinanceiroTx,
  ctx: FinancialContext,
  input: ClosePreviewInput,
) {
  const loaded = await tx.loadClosing(input.agendamentoId)
  let a = assertOwnedClosing(ctx, loaded)
  if (a.status !== 'agendado' && a.status !== 'em_atendimento') {
    throw new ValidationError(`Agendamento ja esta ${a.status}`)
  }
  if (input.adicionalIds !== undefined) {
    if (!Array.isArray(input.adicionalIds) || input.adicionalIds.some(id => typeof id !== 'string' || !id) || new Set(input.adicionalIds).size !== input.adicionalIds.length) throw new ValidationError('Adicionais inválidos')
    const missing = input.adicionalIds.filter(id => !a.adicionais.some(e => e.adicional.id === id))
    const added = missing.length && tx.loadAdditionalItems ? await tx.loadAdditionalItems(a.servico.id, missing, a.profissional.id) : []
    if (added.length !== missing.length || missing.some(id => !added.some(e => e.adicional.id === id))) throw new ValidationError('Adicional não está vinculado ao serviço')
    const all = [...a.adicionais, ...added]
    a = { ...a, adicionais: input.adicionalIds.map(id => all.find(e => e.adicional.id === id)!) }
  }
  a = { ...a, adicionais: [...a.adicionais].sort((x,y) => x.adicional.id.localeCompare(y.adicional.id)) }

  const sublet = a.profissional.tipoVinculo === 'sublocada'
  const rules = input.reguaNome
    ? a.servico.reguas.filter(r => r.nome === input.reguaNome)
    : a.servico.reguas
  if (!sublet && !rules.length) {
    throw new ValidationError('Nenhuma regua de comissao encontrada para este servico')
  }
  const rule = rules[0] ?? {
    id: 'sublocada',
    nome: 'sublocada',
    percentualA: 0,
    percentualB: 0,
    percentualC: 0,
  }
  const precos = [a.servico.precoBase, ...a.adicionais.map(e => e.adicional.preco)]
  const centavos = precos.map(p => Math.round(p * 100))
  const cheio = centavos.reduce((sum, p) => sum + p, 0)
  const cobrado = input.valorCobrado === undefined ? cheio : Math.round(nonnegativeMoney(input.valorCobrado) * 100)
  if (cobrado > cheio) throw new ValidationError('Valor cobrado não pode superar o valor de tabela')
  const rateados = centavos.map(p => cheio ? Number(BigInt(p) * BigInt(cobrado) / BigInt(cheio)) : 0)
  let restantes = cobrado - rateados.reduce((sum, p) => sum + p, 0)
  const ordem = centavos.map((p, i) => ({ i, resto: cheio ? BigInt(p) * BigInt(cobrado) % BigInt(cheio) : BigInt(0) }))
    .sort((x, y) => x.resto === y.resto ? x.i - y.i : x.resto > y.resto ? -1 : 1)
  for (const { i } of ordem) { if (restantes-- <= 0) break; rateados[i]++ }
  const principal = rateados[0] / 100

  const items: ItemComanda[] = [
    {
      tipo: 'principal',
      servico: { ...a.servico, reguas: rules },
      reguaAplicada: rule,
      executanteId: a.profissional.id,
      fornecedorId: input.fornecedorPrincipalId ?? null,
      valorFinal: principal,
      sublocada: sublet,
    },
  ]

  const extraSnapshots: Array<PreviewDigestSnapshot['adicionais'][number]> = []
  for (const [index, extra] of a.adicionais.entries()) {
    if (extra.adicional.salonId !== ctx.salonId) {
      throw new ForbiddenError('Adicional fora do salão')
    }
    const reguas = extra.adicional.reguas
    if (!sublet && extra.adicional.modoComissao === 'proprio' && !reguas.length) {
      throw new ValidationError('Adicional sem régua própria')
    }
    const reguaPropria = reguas[0] ?? null
    items.push({
      tipo: 'adicional',
      adicional: {
        ...extra.adicional,
        preco: rateados[index + 1] / 100,
        reguas,
      },
      reguaPrincipal: rule,
      reguaPropria,
      executanteId: extra.profissionalId,
      fornecedorId: extra.fornecedorId,
      sublocada: sublet,
    })
    extraSnapshots.push({
      adicionalId: extra.adicional.id,
      preco: extra.adicional.preco,
      modoComissao: extra.adicional.modoComissao,
      valorFixo: extra.adicional.valorFixo,
      executanteId: extra.profissionalId,
      fornecedorId: extra.fornecedorId ?? null,
      reguaPropria: reguaPropria
        ? {
            id: reguaPropria.id,
            nome: reguaPropria.nome,
            percentualA: reguaPropria.percentualA,
            percentualB: reguaPropria.percentualB,
            percentualC: reguaPropria.percentualC,
          }
        : null,
    })
  }

  const beneficiaries = Array.from(
    new Set(
      [
        a.profissional.id,
        ...a.adicionais.flatMap(e => [e.profissionalId, e.fornecedorId]),
        input.fornecedorPrincipalId,
        input.assistenteId,
      ].filter((v): v is string => !!v),
    ),
  )
  const activeBeneficiaries = new Set(await tx.activeProfessionalIds(beneficiaries))
  for (const profId of beneficiaries) {
    if (!activeBeneficiaries.has(profId)) {
      throw new NotFoundError('Beneficiário inativo ou de outro salão')
    }
  }

  const gorjeta = nonnegativeMoney(input.valorGorjeta ?? 0)
  const taxaAssistente = nonnegativeMoney(input.taxaAssistente ?? 0)
  const calculated = calculate(items)
  const credits = applyTipAndAssistant(
    sublet
      ? a.profissional.geraFinanceiro
        ? { [a.profissional.id]: calculated.totalFaturamento }
        : {}
      : calculated.totalProfissionais,
    a.profissional.id,
    gorjeta,
    input.assistenteId,
    taxaAssistente,
  )

  const digestSource = buildPreviewDigestInput({
    agendamentoId: a.id,
    profissionalId: a.profissional.id,
    profissionalTipoVinculo: a.profissional.tipoVinculo,
    profissionalGeraFinanceiro: a.profissional.geraFinanceiro,
    servicoId: a.servico.id,
    servicoPrecoBase: a.servico.precoBase,
    reguaAplicada: {
      id: rule.id,
      nome: rule.nome,
      percentualA: rule.percentualA,
      percentualB: rule.percentualB,
      percentualC: rule.percentualC,
    },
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

export class FecharAtendimentoUseCase {
  constructor(
    private readonly commandsFactory: IFinanceiroCommandsFactory,
    private readonly clock: Clock = systemClock,
  ) {}

  async execute(ctx: FinancialContext, input: CloseInput, operationId: string): Promise<CloseResult> {
    const { agendamentoId, formaPagamento, expectedPreviewVersion, ...commandPayload } = input
    const validatedVersion = validateExpectedPreviewVersion(expectedPreviewVersion)
    const runner = this.commandsFactory.forActor(ctx)
    const command = buildCommand(ctx, `fechar:${agendamentoId}`, operationId, {
      agendamentoId,
      formaPagamento,
      ...commandPayload,
    })

    return runner.execute(command, closeReceiptCodec, {
      authorize: async tx => {
        await assertCurrentActor(tx, ctx)
        const loaded = await tx.loadClosing(agendamentoId)
        assertOwnedClosing(ctx, loaded)
      },
      mutate: async tx => {
        const { a, sublet, rule, principal, calculated, gorjeta, credits, previewVersion } =
          await computeClosingPlanOnTx(tx, ctx, {
            agendamentoId,
            formaPagamento,
            ...commandPayload,
          })
        if (validatedVersion !== undefined && validatedVersion !== previewVersion) {
          throw new ConflictError(
            'Prévia de fechamento superada por alteração nos dados ou parâmetros',
            'PREVIEW_SUPERADA',
          )
        }
        const marked = await tx.markFinalized(agendamentoId, a.status)
        if (!marked) throw new ConflictError('Agendamento ja esta finalizado')
        if (input.adicionalIds !== undefined) {
          if (!tx.saveAdditionalItems) throw new Error('Persistência de adicionais indisponível')
          await tx.saveAdditionalItems(agendamentoId, a.adicionais)
        }

        const now = this.clock.now()
        if (input.anotacaoTecnica?.trim()) {
          await tx.writeTechnicalNote({ clienteId: a.cliente.id, agendamentoId, profissionalId: a.profissional.id, texto: input.anotacaoTecnica.trim() })
        }
        await tx.writePayment({
          agendamentoId,
          formaPagamento,
          valorTotal: calculated.totalFaturamento + gorjeta,
          valorServicos: calculated.totalFaturamento,
          valorGorjeta: gorjeta,
          dataPagamento: now,
        })
        if (!sublet) {
          await tx.writeCommissions(agendamentoId, calculated.comissoes)
        }
        for (const [profId, amount] of Object.entries(credits)) {
          if (amount > 0) {
            await tx.creditBalance(profId, amount)
            await tx.appendLedger({
              agendamentoId,
              profissionalId: profId,
              tipoMovimento: 'comissao_profissional',
              descricao: 'Crédito de comissão e gorjeta',
              valor: -amount,
            })
          }
        }
        await tx.appendLedger({
          agendamentoId,
          profissionalId: null,
          tipoMovimento: sublet ? 'receita_sublocada' : 'receita',
          descricao: 'Fechamento de atendimento',
          valor: calculated.totalFaturamento + gorjeta,
        })

        const primary = calculated.comissoes[0]
        const byType = (type: string) =>
          primary?.beneficiarios
            .filter(b => b.tipo === type)
            .reduce((sum, b) => sum + b.valor, 0) ?? 0

        const result: CloseResult = {
          agendamentoId,
          proximoRepasse: tx.nextPayout ? await tx.nextPayout(a.profissional.id, now) : null,
          previewVersion,
          creditosProfissionais: Object.entries(credits).map(([profissionalId, valor]) => ({ profissionalId, valor: roundMoney(valor) })),
          status: 'finalizado',
          valorTotal: roundMoney(calculated.totalFaturamento + gorjeta),
          valorCheio:
            a.servico.precoBase +
            a.adicionais.reduce((sum, e) => sum + e.adicional.preco, 0),
          descontoAplicado: roundMoney(a.servico.precoBase + a.adicionais.reduce((sum, e) => sum + e.adicional.preco, 0) - calculated.totalFaturamento),
          gorjeta,
          formaPagamento,
          reguaUsada: rule.nome,
          comissao: {
            fatiaA: byType('salao'),
            fatiaB: byType('produto'),
            fatiaC: byType('execucao'),
            totalProfissional: roundMoney(
              Object.values(credits).reduce((sum, v) => sum + v, 0),
            ),
            lucroSalao: sublet ? 0 : calculated.totalSalao,
          },
        }

        const events: readonly DomainEventDraft[] = [
          {
            eventType: 'atendimento.concluido',
            schemaVersion: 1,
            salonId: ctx.salonId,
            aggregateType: 'Agendamento',
            aggregateId: a.id,
            occurredAt: now,
            payload: {
              salonId: ctx.salonId,
              agendamentoId: a.id,
              clienteId: a.cliente.id,
              profissionalId: a.profissional.id,
              valorTotal: Math.round((calculated.totalFaturamento + gorjeta) * 100),
              valorGorjeta: Math.round(gorjeta * 100),
              formaPagamento,
            },
          },
        ]

        return { result, events }
      },
    })
  }
}

export class FinanceiroUseCases {
  private readonly fecharUseCase?: FecharAtendimentoUseCase

  constructor(
    private readonly repo: IFinanceiroRepository,
    private readonly commandsFactory?: IFinanceiroCommandsFactory,
    private readonly clock: Clock = systemClock,
  ) {
    const resolvedFactory =
      this.commandsFactory ??
      (this.repo.forActor ? { forActor: this.repo.forActor.bind(this.repo) } : undefined)
    if (resolvedFactory) {
      this.fecharUseCase = new FecharAtendimentoUseCase(resolvedFactory, this.clock)
    }
  }

  private getFactory(): IFinanceiroCommandsFactory | undefined {
    if (this.commandsFactory) return this.commandsFactory
    if (this.repo.forActor) return { forActor: this.repo.forActor.bind(this.repo) }
    return undefined
  }

  async fecharProjetado(ctx: FinancialContext, input: CloseInput, operationId: string) {
    const receipt = await this.fechar(ctx, input, operationId)
    const factory = this.getFactory()
    const recordedCredit = receipt.creditosProfissionais?.find(item => item.profissionalId === ctx.profissionalId)?.valor
    const minhaParte = recordedCredit !== undefined ? recordedCredit : ctx.role === 'profissional' && ctx.profissionalId && factory
      ? await factory.forActor(ctx).run(async tx => {
          await assertCurrentActor(tx, ctx)
          assertOwnedClosing(ctx, await tx.loadClosing(input.agendamentoId))
          return tx.closingProfessionalAmount(input.agendamentoId, ctx.profissionalId!)
        }) : undefined
    return projectClosingReceipt(receipt, ctx.role, minhaParte || minhaParte === 0 ? minhaParte : undefined)
  }

  async previaProjetada(ctx: FinancialContext, input: ClosePreviewInput) {
    return projectClosingPreview(await this.previaFechamento(ctx, input), ctx.role, ctx.profissionalId ?? null)
  }

  private validateCloseBase(input: ClosePreviewInput) {
    if (input.anotacaoTecnica !== undefined && (typeof input.anotacaoTecnica !== 'string' || input.anotacaoTecnica.length > 4000)) throw new ValidationError('Anotação técnica inválida')
    if (
      !input.agendamentoId ||
      !['dinheiro', 'pix', 'debito', 'credito_vista', 'credito_parcelado'].includes(
        input.formaPagamento,
      )
    ) {
      throw new ValidationError('agendamentoId e formaPagamento sao obrigatorios e validos')
    }
    for (const v of [input.valorCobrado, input.valorGorjeta, input.taxaAssistente]) {
      if (v !== undefined) nonnegativeMoney(v)
    }
  }

  fechar(ctx: FinancialContext, input: CloseInput, operationId: string): Promise<CloseResult> {
    return Promise.resolve().then(() => {
      this.validateCloseBase(input)
      validateExpectedPreviewVersion(input.expectedPreviewVersion)
      if (this.fecharUseCase) {
        return this.fecharUseCase.execute(ctx, input, operationId)
      }
      return this.repo.fechar(ctx, input, operationId)
    })
  }

  previaFechamento(
    ctx: FinancialContext,
    input: ClosePreviewInput & { expectedPreviewVersion?: unknown },
  ): Promise<ClosePreview> {
    return Promise.resolve().then(async () => {
      if ('expectedPreviewVersion' in input && input.expectedPreviewVersion !== undefined) {
        throw new ValidationError('expectedPreviewVersion nao e permitido na previa')
      }
      this.validateCloseBase(input)
      const factory = this.getFactory()
      if (!factory) {
        return this.repo.previaFechamento(ctx, input)
      }
      return factory.forActor(ctx).run(async tx => {
        await assertCurrentActor(tx, ctx)
        const { a, sublet, principal, calculated, gorjeta, credits, previewVersion } =
          await computeClosingPlanOnTx(tx, ctx, input)
        const profissionais = Object.entries(credits)
          .filter(([, valor]) => valor > 0)
          .sort(([idA], [idB]) => idA.localeCompare(idB))
          .map(([profissionalId, valor]) => ({ profissionalId, valor: roundMoney(valor) }))
        return {
          agendamentoId: a.id,
          proximoRepasse: tx.nextPayout ? await tx.nextPayout(a.profissional.id, this.clock.now()) : null,
          unit: 'BRL',
          valorServicos: roundMoney(calculated.totalFaturamento),
          valorGorjeta: roundMoney(gorjeta),
          valorTotal: roundMoney(calculated.totalFaturamento + gorjeta),
          descontoAplicado: roundMoney(a.servico.precoBase + a.adicionais.reduce((sum, e) => sum + e.adicional.preco, 0) - calculated.totalFaturamento),
          distribuicao: {
            salao: sublet ? 0 : roundMoney(calculated.totalSalao),
            profissionais,
          },
          previewVersion,
        }
      })
    })
  }

  pagar(
    ctx: FinancialContext,
    input: { profissionalId: string; valor: number },
    id: string,
  ): Promise<PaymentResult> {
    requireRole(ctx, ['gestor'])
    if (!input.profissionalId || nonnegativeMoney(input.valor) <= 0) {
      throw new ValidationError('profissionalId e valor sao obrigatorios')
    }
    const factory = this.getFactory()
    if (!factory) return this.repo.pagar(ctx, input, id)

    const runner = factory.forActor(ctx)
    const command = buildCommand(ctx, `pagar:${input.profissionalId}`, id, input)
    return runner.execute(command, paymentReceiptCodec, {
      authorize: async tx => {
        await assertCurrentActor(tx, ctx)
        const active = await tx.activeProfessionalIds([input.profissionalId])
        if (!active.includes(input.profissionalId)) {
          throw new NotFoundError('Profissional nao encontrada')
        }
      },
      mutate: async tx => {
        const saldo = await tx.loadBalance(input.profissionalId)
        if (!saldo) throw new NotFoundError('Saldo nao encontrado')
        const amount = nonnegativeMoney(input.valor)
        if (amount > saldo.saldoAPagar) {
          throw new ValidationError('Valor excede o saldo disponivel')
        }
        const changed = await tx.changeBalance(input.profissionalId, -amount, amount)
        if (!changed) {
          throw new ValidationError('Saldo insuficiente para realizar o repasse')
        }
        const entry=await tx.appendLedger({
          agendamentoId: null,
          profissionalId: input.profissionalId,
          tipoMovimento: 'pagamento_profissional',
          formaSaida:'pix',
          descricao: `Repasse: ${saldo.nome}`,
          valor: -amount,
        })
        return {
          result: {
            profissional: saldo.nome,
            valorRepasse: amount,
            saldoRestante: roundMoney(saldo.saldoAPagar - amount),
          },
          events: [{eventType:'repasse.registrado',schemaVersion:1,salonId:ctx.salonId,aggregateType:'Ledger',aggregateId:entry.id,occurredAt:this.clock.now(),payload:{salonId:ctx.salonId,repasseId:entry.id,profissionalId:input.profissionalId,valor:amount,forma:'pix'}}],
        }
      },
    })
  }

  estornar(ctx: FinancialContext, originalId: string, op: string): Promise<EntryResult> {
    requireRole(ctx, ['gestor'])
    const factory = this.getFactory()
    if (!factory) return this.repo.estornar(ctx, originalId, op)

    const runner = factory.forActor(ctx)
    const command = buildCommand(ctx, `estornar:${originalId}`, op, { originalId })
    return runner.execute(command, entryReceiptCodec, {
      authorize: async tx => {
        await assertCurrentActor(tx, ctx)
        const existing = await tx.loadLedger(originalId)
        if (!existing) throw new NotFoundError('Transação não encontrada')
      },
      mutate: async tx => {
        const original = await tx.loadLedger(originalId)
        if (!original) throw new NotFoundError('Transação não encontrada')
        if (original.estornoDeId || (await tx.findReversal(originalId))) {
          throw new ConflictError('Transação já estornada ou é estorno')
        }
        if (original.profissionalId) {
          const delta =
            original.tipoMovimento === 'pagamento_profissional'
              ? -original.valor
              : original.valor
          const minimumBefore = delta < 0 ? -delta : null
          const updated = await tx.changeBalance(original.profissionalId, delta, minimumBefore)
          if (!updated) throw new ValidationError('Saldo insuficiente para estorno')
        }
        const entry = await tx.appendLedger({
          agendamentoId: original.agendamentoId,
          profissionalId: original.profissionalId,
          tipoMovimento: 'estorno',
          descricao: `Estorno: ${original.descricao}`,
          valor: -original.valor,
          estornoDeId: originalId,
        })
        return {
          result: { id: entry.id, valor: roundMoney(entry.valor) },
          events: [],
        }
      },
    })
  }

  despesa(
    ctx: FinancialContext,
    input: { valor: number; descricao: string },
    op: string,
  ): Promise<EntryResult> {
    requireRole(ctx, ['gestor'])
    if (nonnegativeMoney(input.valor) <= 0 || !input.descricao?.trim()) {
      throw new ValidationError('Descrição e valor obrigatórios')
    }
    const factory = this.getFactory()
    if (!factory) return this.repo.despesa(ctx, input, op)

    const runner = factory.forActor(ctx)
    const command = buildCommand(ctx, 'despesa', op, input)
    return runner.execute(command, entryReceiptCodec, {
      authorize: async tx => {
        await assertCurrentActor(tx, ctx)
      },
      mutate: async tx => {
        const amount = -nonnegativeMoney(input.valor)
        const entry = await tx.appendLedger({
          agendamentoId: null,
          profissionalId: null,
          tipoMovimento: 'despesa',
          descricao: input.descricao.trim(),
          valor: amount,
        })
        return {
          result: { id: entry.id, valor: roundMoney(entry.valor) },
          events: [],
        }
      },
    })
  }

  fecharCaixa(ctx: FinancialContext, date: string, op: string): Promise<CashClosingResult> {
    requireRole(ctx, ['gestor'])
    const factory = this.getFactory()
    if (!factory) return this.repo.fecharCaixa(ctx, date, op)

    const civilKey = getDayBoundsUTC(date).start
    const runner = factory.forActor(ctx)
    const command = buildCommand(ctx, `caixa:${date}`, op, { date })
    return runner.execute(command, cashClosingReceiptCodec, {
      authorize: async tx => {
        await assertCurrentActor(tx, ctx)
      },
      mutate: async tx => {
        const zone = toIanaTimeZone(await tx.salonTimeZone())
        const { start, end } = civilDayBounds(toCivilDate(date), zone)
        const rows = await tx.listLedgerForClosing(start, end)
        const total = Math.round(rows.reduce((sum, row) => sum + row.valor, 0) * 100)
        const caixa = await tx.createCashClosing(civilKey, total)
        return {
          result: { id: caixa.id, data: date, totalCentavos: total },
          events: [],
        }
      },
    })
  }

  resumo(ctx: FinancialContext, q: FinancialQuery) {
    requireRole(ctx, ['gestor'])
    return this.repo.resumo(ctx, q)
  }

  historico(ctx: FinancialContext, q: FinancialQuery) {
    requireRole(ctx, ['gestor'])
    return this.repo.historico(ctx, q)
  }

  movimentos(ctx: FinancialContext, q: FinancialMovementsQuery) {
    return Promise.resolve().then(() => {
      requireRole(ctx, ['gestor'])
      parseMovementsQuery(q)
      return this.repo.movimentos(ctx, q)
    })
  }

  saldos(ctx: FinancialContext) {
    requireRole(ctx, ['gestor'])
    return this.repo.saldos(ctx)
  }

  profissional(ctx: FinancialContext) {
    if (ctx.role !== 'profissional') throw new ForbiddenError('Acesso restrito a profissionais')
    return this.repo.profissional(ctx)
  }

  closingContext(ctx: FinancialContext, id: string) {
    if (!id) throw new ValidationError('agendamentoId obrigatorio')
    return this.repo.closingContext(ctx, id)
  }
}
