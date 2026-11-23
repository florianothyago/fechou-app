import { renderModelo } from '../../domain/MessageTemplates'
import { prepararEntregaWhatsApp } from './WhatsAppOutboxV3'
import { communicationCivil } from '../../domain/CommunicationTime'
import { randomUUID } from 'node:crypto'
import { retention } from '@/modules/clientes'
import type {
  DomainEventDraft,
  DurableCommand,
  JsonValue as DurableJsonValue,
} from '@/shared/application/ports/IDurableOperation'
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '@/shared/errors/domain-errors'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { requireRole } from '@/shared/http/tenant-context'
import {
  hookValidity,
  messageEligibility,
  normalizeWhatsApp,
  preparedCommunicationCodec,
  remindersReceiptCodec,
  renderHook,
  whatsAppLink,
} from '../../domain/MessagePolicy'
import type {
  ComunicacaoTx,
  EligibilitySnapshot,
  IBookingLinkBuilder,
  IComunicacaoCommandsFactory,
  MessageCompletion,
  PlannedMessage,
} from '../ports/ComunicacaoTx'
import type {
  ClaimedMessage,
  CommunicationBacklogDiagnosis,
  CommunicationBacklogRawMetrics,
  CommunicationInput,
  EventClaim,
  GatewayResult,
  IComunicacaoRepository,
  MessageClaim,
  MessagingGateway,
  PreparedCommunication,
  WorkerOperationalStatus,
} from '../ports/IComunicacaoRepository'

const CONSUMER_ID = 'comunicacao-v1'
const leaseUntilFrom = (now: Date) => new Date(now.getTime() + 30000)
const isPromotionalType = (type: string) => ['PROMOCAO', 'REATIVACAO','ANIVERSARIO'].includes(type)

function sanitizeJsonInput(input: Record<string, unknown>): Record<string, DurableJsonValue> {
  const out: Record<string, DurableJsonValue> = {}
  for (const [k, v] of Object.entries(input)) {
    if (v === undefined) continue
    if (Array.isArray(v)) {
      out[k] = v.filter(item => item !== undefined) as DurableJsonValue
    } else {
      out[k] = v as DurableJsonValue
    }
  }
  return out
}

export function evaluateEligibility(
  snapshot: EligibilitySnapshot,
  tipo: string,
  now: Date,
  canal?:string,
): string | null {
  const { customer, salon, appointments, lastPromotionSentAt } = snapshot
  const localNow=communicationCivil(now,salon.timeZone),localLast=lastPromotionSentAt?communicationCivil(lastPromotionSentAt,salon.timeZone):null
  const future = appointments.some(
    a =>
      ['agendado', 'confirmado', 'em_andamento', 'em_atendimento'].includes(a.status) &&
      a.dataHora > localNow,
  )
  const retentionResult = retention({
    ativo: customer.ativo,
    optOutComunicacao: customer.optOutComunicacao,
    telefone: customer.telefone,
    datasVisitasFinalizadasUTC: appointments
      .filter(a => a.status === 'finalizado')
      .map(a => a.dataHora),
    temAgendamentoFuturoAtivo: future,
    dataUltimoDisparoPromoOuReativacaoUTC: localLast,
    hojeUTC: localNow,
    cicloDefaultSalaoDias: salon.cicloRetornoPadraoDias,
    cooldownDias: salon.cooldownPromoDias,
  })
  return messageEligibility({
    tipo,
    telefone: customer.telefone,
    ativo: customer.ativo,
    optOut: customer.optOutComunicacao || (canal==='EMAIL' && customer.optOutEmail===true),
    futuro: future,
    lastPromo: localLast,
    now:localNow,
    cooldownDias: salon.cooldownPromoDias,
    retentionEligible: retentionResult.atrasadaParaRetorno,canal,email:customer.email,
  })
}

export async function planHookOnTx(
  tx: ComunicacaoTx,
  salonId: string,
  claim: EventClaim,
  now: Date,
  linkBuilder?: IBookingLinkBuilder,
): Promise<{ skipped: boolean; reason: string | null }> {
  if (!(await tx.heldEvent(claim, now))) {
    return { skipped: true, reason: 'LEASE_PERDIDO' }
  }
  if(claim.eventType==='lista-espera.vaga'){
   const o=await tx.ofertaEspera?.(claim.aggregateId,now)
   if(!o){await tx.completeEvent(claim,'OFERTA_EXPIRADA_OU_REMOVIDA',now);return {skipped:true,reason:'OFERTA_EXPIRADA_OU_REMOVIDA'}}
   const modelo=await tx.modelo?.('LISTA_ESPERA','WHATSAPP')
   const conteudo=renderModelo(modelo?.texto??'{{cliente}}, abriu uma vaga em {{data}} no {{salao}}. Reserve em até 30 minutos: {{link}}',{cliente:o.nome,salao:o.salonNome,data:o.inicio,link:o.link,servico:''})
   const reason=modelo&&!modelo.ativo?'MODELO_DESATIVADO':!normalizeWhatsApp(o.telefone)?'SEM_TELEFONE':null
   await tx.upsertHook({clienteId:o.clienteId,agendamentoId:null,campanhaId:null,tipo:'LISTA_ESPERA',canal:'WHATSAPP_LINK',telefoneDestino:normalizeWhatsApp(o.telefone)??'',conteudo,waMeUrl:whatsAppLink(o.telefone,conteudo),nextAttemptAt:now,status:reason?'BLOQUEADO_REGRA':'PENDENTE',motivoStatus:reason,chaveIdempotencia:`hook:${CONSUMER_ID}:${claim.eventId}`})
   await tx.completeEvent(claim,reason,now);return {skipped:!!reason,reason}
  }
  const a = await tx.bookingForHook(claim.aggregateId)
  let reason: string | null = !a ? 'AGENDAMENTO_REMOVIDO' : null
  if (a) {
    if (
      a.cliente.salonId !== salonId ||
      a.profissional.salonId !== salonId ||
      a.servico.salonId !== salonId
    ) {
      throw new ForbiddenError('Relacionamento de comunicação fora do salão')
    }
    const payload = (claim.payload ?? {}) as Record<string, unknown>
    reason = hookValidity(
      claim.eventType,
      payload,
      a,
      new Date(claim.occurredAt),
      now,a.salon.timeZone,
    )
    if (payload.clienteId && payload.clienteId !== a.clienteId) {
      reason = 'RELACIONAMENTO_ALTERADO'
    }
    if (!reason) {
      const tipo = (
        {
          'agendamento.criado': 'CONFIRMACAO',
          'agendamento.lembrete': 'LEMBRETE',
          'agendamento.alterado': 'ALTERACAO',
          'atendimento.concluido': 'POS_ATENDIMENTO',
        } as Record<string, string>
      )[claim.eventType]
      const eligSnap = await tx.eligibility(a.clienteId)
      const modelo=await tx.modelo?.(tipo,'WHATSAPP')
      const blocked = modelo&&!modelo.ativo?'MODELO_DESATIVADO':eligSnap ? evaluateEligibility(eligSnap, tipo, now) : 'CLIENTE_NAO_ENCONTRADO'
      const link =
        tipo==='POS_ATENDIMENTO' && tx.criarLinkRetorno
          ? await tx.criarLinkRetorno(a.clienteId,a.id,a.salon.slug,now)
          : a.publicActorId && linkBuilder
          ? await linkBuilder.build({
              actorId: a.publicActorId,
              salonId,
              bookingId: a.id,
              slug: a.salon.slug,
            })
          : ''
      const rendered = modelo?renderModelo(modelo.texto,{cliente:a.cliente.nome,servico:a.servico.nome,salao:a.salon.nome,data:a.dataHora.toLocaleString('pt-BR',{timeZone:'UTC'}),link}):
        payload.motivo === 'cancelado'
          ? `Agendamento cancelado: ${a.cliente.nome}, ${a.servico.nome}, ${a.salon.nome}.`
          : renderHook(tipo, {
              cliente: a.cliente.nome,
              servico: a.servico.nome,
              data: a.dataHora,
              salon: a.salon.nome,
              link,
            })
      const content=tipo==='POS_ATENDIMENTO' && link && !rendered.includes(link) ? `${rendered} ${link}` : rendered
      const key = `hook:${CONSUMER_ID}:${claim.eventId}`
      const planned: PlannedMessage = {
        variaveis:{cliente:a.cliente.nome,servico:a.servico.nome,salao:a.salon.nome,data:a.dataHora.toLocaleString('pt-BR',{timeZone:'UTC'}),link},
        clienteId: a.clienteId,
        agendamentoId: a.id,
        campanhaId: null,
        tipo,
        canal: a.salon.webhookUrl ? 'WEBHOOK' : 'WHATSAPP_LINK',
        telefoneDestino: normalizeWhatsApp(a.cliente.telefone) ?? '',
        conteudo: content,
        waMeUrl: whatsAppLink(a.cliente.telefone, content),
        nextAttemptAt: now,
        status: blocked ? 'BLOQUEADO_REGRA' : 'PENDENTE',
        motivoStatus: blocked,
        chaveIdempotencia: key,
      }
      await tx.upsertHook(planned)
      if(a.cliente.email&&['agendamento.criado','atendimento.concluido'].includes(claim.eventType)){
       const emailTipo=claim.eventType==='atendimento.concluido'?'RECIBO':'CONFIRMACAO',emailModelo=await tx.modelo?.(emailTipo,'EMAIL')
       const emailReason=emailModelo&&!emailModelo.ativo?'MODELO_DESATIVADO':eligSnap?evaluateEligibility(eligSnap,emailTipo,now,'EMAIL'):'CLIENTE_NAO_ENCONTRADO'
       const recibo=typeof payload.valorTotal==='number'?`Recibo: ${a.servico.nome}, total R$ ${(payload.valorTotal/100).toFixed(2)}, ${a.salon.nome}.`:content
       const emailContent=emailModelo?renderModelo(emailModelo.texto,{cliente:a.cliente.nome,servico:a.servico.nome,salao:a.salon.nome,data:a.dataHora.toISOString().slice(0,16),link}):emailTipo==='RECIBO'?recibo:content
       await tx.upsertHook({...planned,tipo:emailTipo,canal:'EMAIL',emailDestino:a.cliente.email,conteudo:emailContent,waMeUrl:'',status:emailReason?'BLOQUEADO_REGRA':'PENDENTE',motivoStatus:emailReason,chaveIdempotencia:`${key}:email`})
      }
      reason = blocked
    }
  }
  await tx.completeEvent(claim, reason, now)
  return { skipped: !!reason, reason }
}

export async function claimMessageOnTx(
  tx: ComunicacaoTx,
  owner: string,
  now: Date,
): Promise<MessageClaim | null> {
  const message = await tx.nextDueMessageForUpdate(now)
  if (!message) return null
  if ('skip' in message) return message
  await tx.lockCustomer(message.clienteId)
  const eligSnap = await tx.eligibility(message.clienteId)
  const salon = eligSnap?.salon ?? (await tx.salon())
  if (!eligSnap || !salon) {
    await tx.blockMessage(message.id, 'CLIENTE_NAO_ENCONTRADO')
    return { skip: true }
  }
  const customer = eligSnap.customer
  let blocked = evaluateEligibility(eligSnap, message.tipo, now)
  if (normalizeWhatsApp(customer.telefone) !== message.telefoneDestino) {
    blocked = 'DESTINO_ALTERADO'
  }
  if (!blocked && message.agendamentoId && tx.deliveryAppointment) {
    const prefix = `hook:${CONSUMER_ID}:`
    const eventId = message.chaveIdempotencia.startsWith(prefix)
      ? message.chaveIdempotencia.slice(prefix.length)
      : null
    const appointment = await tx.deliveryAppointment(message.agendamentoId, eventId)
    if (!appointment) {
      blocked = 'AGENDAMENTO_REMOVIDO'
    } else if (appointment.clienteId !== message.clienteId) {
      blocked = 'RELACIONAMENTO_ALTERADO'
    } else if (appointment.sourceEvent) {
      blocked = hookValidity(
        appointment.sourceEvent.eventType,
        (appointment.sourceEvent.payload ?? {}) as Record<string, unknown>,
        appointment,
        new Date(appointment.sourceEvent.occurredAt),
        now,eligSnap.salon.timeZone,
      )
    } else {
      const syntheticType =
        (
          {
            CONFIRMACAO: 'agendamento.criado',
            LEMBRETE: 'agendamento.lembrete',
            ALTERACAO: 'agendamento.alterado',
            POS_ATENDIMENTO: 'atendimento.concluido',
          } as Record<string, string>
        )[message.tipo] ?? message.tipo
      blocked = hookValidity(syntheticType, {}, appointment, message.createdAt, now,eligSnap.salon.timeZone)
    }
  }
  if (
    isPromotionalType(message.tipo) &&
    (await tx.promotionInFlight(customer.id, message.id, now))
  ) {
    blocked = 'ENVIO_PROMOCIONAL_EM_CURSO'
  }
  if (blocked) {
    await tx.blockMessage(message.id, blocked)
    return { skip: true }
  }
  if (!salon.webhookUrl) {
    await tx.useWhatsAppLink(message.id)
    return { skip: true }
  }
  let entrega:Record<string,unknown>|undefined
  if(tx.contextoWhatsApp){
    const context=await tx.contextoWhatsApp(message.tipo,message.telefoneDestino)
    if(!context.ativa){await tx.useWhatsAppLink(message.id);return {skip:true}}
    const stored=message.variaveis&&typeof message.variaveis==='object'&&!Array.isArray(message.variaveis)?message.variaveis as Record<string,string>:{}
    try {
      const plan=prepararEntregaWhatsApp({mensagemId:message.id,salonId:message.salonId,tipo:message.tipo,telefone:message.telefoneDestino,texto:message.conteudo,ultimaEntrada:context.ultimaEntrada,modelo:context.modelo,variaveis:{cliente:customer.nome,salao:salon.nome,...stored},now})
      await tx.gravarMetadadosWhatsApp?.(message.id,plan)
      entrega=plan
    }catch(error){await tx.blockMessage(message.id,error&&typeof error==='object'&&'code'in error&&typeof error.code==='string'?error.code:'MODELO_META_INVALIDO');return {skip:true}}
  }
  const updated = await tx.acquireMessage(message.id, owner, leaseUntilFrom(now))
  return {
    ...updated,
    webhookUrl: salon.webhookUrl,
    webhookSecret: salon.webhookSecret,
    ...(entrega?{entrega}:{}),
  }
}

export function buildMessageCompletion(
  message: ClaimedMessage,
  result: GatewayResult,
  now: Date,
): MessageCompletion {
  const sent = result.ok && !result.simulated
  return {
    status: result.simulated ? 'PREPARADA_TESTE' : result.ok ? 'ENVIADO' : 'FALHOU',
    ...(sent && result.providerMessageId ? { providerMessageId: result.providerMessageId } : {}),
    erroDetalhe: result.error ?? null,
    resultadoIncerto: result.uncertain ?? false,
    enviadoEm: sent ? now : null,
    nextAttemptAt:
      !result.ok && !result.uncertain && message.attempts < 5
        ? new Date(now.getTime() + 60000 * message.attempts)
        : null,
  }
}

export async function prepareCommunicationWithRunner(
  factory: IComunicacaoCommandsFactory,
  ctx: TenantRequestContext,
  input: CommunicationInput,
  key: string,
  now: Date,
): Promise<PreparedCommunication> {
  const runner = factory.forSalon(ctx.salonId)
  const command: DurableCommand = {
    salonId: ctx.salonId,
    actorId: `user:${ctx.userId}`,
    operationScope: `crm:${input.tipo}`,
    operationId: key,
    input: sanitizeJsonInput(input as unknown as Record<string, unknown>),
  }
  return runner.execute(command, preparedCommunicationCodec, {
    authorize: async () => {},
    mutate: async tx => {
      const salon = await tx.salon()
      if (!salon) throw new NotFoundError('Salao nao encontrado')
      if (input.tipo === 'DIRETA' && !input.clienteId) {
        throw new ValidationError('clienteId obrigatorio')
      }
      const ids = input.tipo === 'DIRETA' ? [input.clienteId!] : (input.clienteIds ?? null)
      if (ids && (!Array.isArray(ids) || ids.some((id: unknown) => typeof id !== 'string'))) {
        throw new ValidationError('Lista de clientes inválida')
      }
      const customers = await tx.customers(ids)
      if (ids && new Set(ids).size !== customers.length) {
        throw new NotFoundError('Cliente nao encontrado')
      }
      const campaign =
        input.tipo === 'PROMOCAO'
          ? await tx.createCampaign(String(input.nome ?? 'Campanha'), input.conteudo)
          : null
      const links: Array<{
        id: string
        clienteId: string
        nome: string
        waMeUrl: string
        status: string
        motivoStatus: string | null
      }> = []
      for (const customer of customers) {
        const eligSnap = await tx.eligibility(customer.id)
        const reason = eligSnap
          ? evaluateEligibility(eligSnap, input.tipo, now)
          : 'CLIENTE_NAO_ENCONTRADO'
        const message = await tx.createMessage({
          clienteId: customer.id,
          agendamentoId: null,
          campanhaId: campaign?.id ?? null,
          tipo: input.tipo,
          canal: salon.webhookUrl ? 'WEBHOOK' : 'WHATSAPP_LINK',
          telefoneDestino: normalizeWhatsApp(customer.telefone) ?? '',
          conteudo: input.conteudo,
          waMeUrl: whatsAppLink(customer.telefone, input.conteudo),
          nextAttemptAt: now,
          status: reason ? 'BLOQUEADO_REGRA' : 'PENDENTE',
          motivoStatus: reason,
          chaveIdempotencia: `manual:${input.tipo}:${key}:${customer.id}`,
        })
        links.push({
          id: message.id,
          clienteId: customer.id,
          nome: customer.nome,
          waMeUrl: message.waMeUrl,
          status: message.status,
          motivoStatus: message.motivoStatus,
        })
      }
      return {
        result: {
          campanhaId: campaign?.id ?? null,
          links,
          bloqueados: links.filter(m => m.status === 'BLOQUEADO_REGRA').length,
        },
        events: [],
      }
    },
  })
}

export async function emitRemindersWithRunner(
  factory: IComunicacaoCommandsFactory,
  ctx: TenantRequestContext,
  key: string,
  now: Date,
): Promise<{ emitidos: number }> {
  const runner = factory.forSalon(ctx.salonId)
  const command: DurableCommand = {
    salonId: ctx.salonId,
    actorId: `user:${ctx.userId}`,
    operationScope: 'crm:reminders',
    operationId: key,
    input: { civilDay: now.toISOString().slice(0, 10) },
  }
  return runner.execute(command, remindersReceiptCodec, {
    authorize: async () => {},
    mutate: async tx => {
      const candidates = await tx.reminderCandidates(
        now,
        new Date(now.getTime() + 86400000),
      )
      const events: DomainEventDraft[] = []
      for (const a of candidates) {
        const occurrence =
          a.latestSourceEventId ?? `legacy:${a.id}:${a.createdAt.toISOString()}`
        if (await tx.hasReminderOccurrence(a.id, occurrence)) continue
        events.push({
          salonId: ctx.salonId,
          aggregateType: 'Agendamento',
          aggregateId: a.id,
          eventType: 'agendamento.lembrete',
          schemaVersion: 1,
          occurredAt: now,
          payload: {
            salonId: ctx.salonId,
            agendamentoId: a.id,
            clienteId: a.clienteId,
            profissionalId: a.profissionalId,
            dataHoraIso: a.dataHora.toISOString(),
            sourceOccurrenceId: occurrence,
          },
        })
      }
      return { result: { emitidos: events.length }, events }
    },
  })
}

export function classifyCommunicationBacklog(
  salonId: string,
  metrics: CommunicationBacklogRawMetrics,
  deliveryEnabled: boolean,
  now: Date,
  stalledThresholdMs = 120000,
): CommunicationBacklogDiagnosis {
  let operationalStatus: WorkerOperationalStatus = 'idle'
  const hasExpiredLeases =
    metrics.expiredEventLeasesCount > 0 || metrics.expiredMessageLeasesCount > 0
  const hasStalledPendingEvent =
    metrics.oldestPendingEventAgeMs !== null &&
    metrics.oldestPendingEventAgeMs >= stalledThresholdMs

  if (metrics.uncertainMessagesCount > 0) {
    operationalStatus = 'attention_uncertain'
  } else if (hasExpiredLeases || hasStalledPendingEvent) {
    operationalStatus = 'backlog_stalled'
  } else if (metrics.dueWebhookMessagesCount > 0 && !deliveryEnabled) {
    operationalStatus = 'provider_disabled'
  } else if (metrics.pendingEventsCount > 0 || metrics.dueWebhookMessagesCount > 0) {
    operationalStatus = 'ready'
  }

  return {
    salonId,
    ...metrics,
    deliveryEnabled,
    operationalStatus,
    evaluatedAtIso: now.toISOString(),
  }
}

export class ComunicacaoUseCases {
  constructor(
    private readonly repo: IComunicacaoRepository,
    private readonly gateway: MessagingGateway,
    private readonly clock: () => Date = () => new Date(),
    private readonly commandsFactory?: IComunicacaoCommandsFactory,
    private readonly linkBuilder?: IBookingLinkBuilder,
  ) {}

  private getFactory(): IComunicacaoCommandsFactory | undefined {
    if (this.commandsFactory) return this.commandsFactory
    if (this.repo.forSalon) return { forSalon: this.repo.forSalon.bind(this.repo) }
    return undefined
  }

  private getLinkBuilder(): IBookingLinkBuilder | undefined {
    return this.linkBuilder ?? this.repo.bookingLinkBuilder
  }

  async process(ctx: TenantRequestContext, limit = 25) {
    requireRole(ctx, ['gestor'])
    const owner = randomUUID()
    const count = Math.max(1, Math.min(100, Number(limit) || 25))
    let processed = 0
    let sent = 0
    let failed = 0
    const factory = this.getFactory()
    const linkBuilder = this.getLinkBuilder()

    for (let i = 0; i < count; i++) {
      const claim = await this.repo.claimEvent(ctx.salonId, owner, this.clock())
      if (!claim) break
      try {
        if (factory) {
          await factory.forSalon(ctx.salonId).run(tx =>
            planHookOnTx(tx, ctx.salonId, claim, this.clock(), linkBuilder),
          )
        } else {
          await this.repo.planHook(ctx.salonId, claim, this.clock())
        }
        processed++
      } catch {
        if (this.repo.failEvent) {
          await this.repo.failEvent(ctx.salonId, claim, 'PLANEJAMENTO_FALHOU', this.clock())
        } else {
          await this.repo.failClaim(ctx.salonId, claim, 'PLANEJAMENTO_FALHOU', this.clock())
        }
        failed++
      }
    }

    for (let i = 0; i < count; i++) {
      const now = this.clock()
      const message = factory
        ? await factory.forSalon(ctx.salonId).run(tx => claimMessageOnTx(tx, owner, now))
        : await this.repo.claimMessage(ctx.salonId, owner, now)
      if (!message) break
      if (message.skip) continue
      let result: GatewayResult
      try {
        result = await this.gateway.send({
          url: message.webhookUrl,
          secret: message.webhookSecret,
          key: message.chaveIdempotencia,
          payload: message.entrega ?? {
            id: message.id,
            salonId: ctx.salonId,
            tipo: message.tipo,
            telefone: message.telefoneDestino,
            conteudo: message.conteudo,
          },
        })
      } catch {
        result = { ok: false, error: 'RESULTADO_INCERTO', uncertain: true }
      }
      const finishNow = this.clock()
      const completed = factory
        ? await factory.forSalon(ctx.salonId).run(tx =>
            tx.finishMessage(
              { id: message.id, owner: message.leaseOwner ?? owner, now: finishNow },
              buildMessageCompletion(message, result, finishNow),
            ),
          )
        : await this.repo.completeMessage(ctx.salonId, message, result, finishNow)
      if (completed) {
        if (result.ok && !result.simulated) sent++
        else if (!result.ok) failed++
      }
    }
    return { processados: processed, enviados: sent, falhas: failed }
  }

  async send(ctx: TenantRequestContext, input: CommunicationInput, key: string) {
    requireRole(ctx, ['gestor'])
    if (
      typeof input.conteudo !== 'string' ||
      !input.conteudo.trim() ||
      input.conteudo.length > 1600
    ) {
      throw new ValidationError('Mensagem deve conter entre 1 e 1600 caracteres')
    }
    if (!['DIRETA', 'PROMOCAO', 'REATIVACAO'].includes(input.tipo)) {
      throw new ValidationError('Tipo de comunicação inválido')
    }
    if (input.tipo === 'PROMOCAO' && (!input.nome || typeof input.nome !== 'string')) {
      throw new ValidationError('Nome da campanha obrigatório')
    }
    const factory = this.getFactory()
    const prepared = factory
      ? await prepareCommunicationWithRunner(factory, ctx, input, key, this.clock())
      : await this.repo.prepare(ctx, input, key, this.clock())
    const processing = await this.process(ctx)
    return { ...prepared, ...processing }
  }

  list(ctx: TenantRequestContext) {
    requireRole(ctx, ['gestor'])
    return this.repo.list(ctx)
  }

  campaigns(ctx: TenantRequestContext) {
    requireRole(ctx, ['gestor'])
    return this.repo.campaigns(ctx)
  }

  async reminders(ctx: TenantRequestContext, key: string) {
    requireRole(ctx, ['gestor'])
    const factory = this.getFactory()
    const emitted = factory
      ? await emitRemindersWithRunner(factory, ctx, key, this.clock())
      : await this.repo.reminders(ctx, key, this.clock())
    return { emissao: emitted, ...(await this.process(ctx)) }
  }

  async diagnoseBacklog(
    ctx: TenantRequestContext,
    options: { deliveryEnabled?: boolean; stalledThresholdMs?: number } = {},
  ): Promise<CommunicationBacklogDiagnosis> {
    requireRole(ctx, ['gestor'])
    const now = this.clock()
    const deliveryEnabled =
      options.deliveryEnabled ?? process.env.FECHOU_WEBHOOK_DELIVERY_ENABLED === 'true'
    const raw: CommunicationBacklogRawMetrics = this.repo.backlogMetrics
      ? await this.repo.backlogMetrics(ctx.salonId, now)
      : {
          pendingEventsCount: 0,
          oldestPendingEventAgeMs: null,
          expiredEventLeasesCount: 0,
          dueWebhookMessagesCount: 0,
          expiredMessageLeasesCount: 0,
          uncertainMessagesCount: 0,
          retryableFailedMessagesCount: 0,
          blockedMessagesCount: 0,
        }
    return classifyCommunicationBacklog(
      ctx.salonId,
      raw,
      deliveryEnabled,
      now,
      options.stalledThresholdMs,
    )
  }
}
