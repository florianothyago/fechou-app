import { communicationCivil } from '../domain/CommunicationTime'
import { createHash } from 'node:crypto'
import { Prisma, type PrismaClient } from '@prisma/client'
import { db } from '@/lib/db'
import { exigirAppUrl } from '@/shared/config/runtime'
import type { IDurableOperation } from '@/shared/application/ports/IDurableOperation'
import type { IUnitOfWork } from '@/shared/application/ports/IUnitOfWork'
import { appendEvents, PrismaOperationRunner } from '@/shared/events/transactional-outbox'
import { bookingGrant, personalLinkToken } from '@/shared/http/public-booking'
import type {
  CommunicationCustomer,
  CommunicationSalon,
  ComunicacaoTx,
  DeliveryAppointmentSnapshot,
  EligibilitySnapshot,
  HookBooking,
  IBookingLinkBuilder,
  IComunicacaoCommandsFactory,
  MessageCompletion,
  MessageLease,
  PlannedMessage,
  ReminderCandidate,
} from '../application/ports/ComunicacaoTx'
import type { EventClaim, JsonValue, MessageRecord } from '../application/ports/IComunicacaoRepository'

export const CONSUMER_ID = 'comunicacao-v1'

export class LocalBookingLinkBuilder implements IBookingLinkBuilder {
  async build(input: {
    actorId: string
    salonId: string
    bookingId: string
    slug: string
  }): Promise<string> {
    const origin = exigirAppUrl()
    const grant = await bookingGrant(input.actorId, input.salonId, input.bookingId)
    return `${origin}/${input.slug}/reagendar/${input.bookingId}?token=${encodeURIComponent(grant)}`
  }
}

export class PrismaComunicacaoTx implements ComunicacaoTx {
  constructor(
    private readonly tx: Prisma.TransactionClient,
    private readonly salonId: string,
  ) {}

  async criarLinkRetorno(clienteId:string,agendamentoId:string,slug:string,now:Date) {
    const origin = exigirAppUrl()
    const token=await personalLinkToken(this.salonId,clienteId)
    await this.tx.linkPessoalCliente.create({data:{salonId:this.salonId,clienteId,agendamentoOrigemId:agendamentoId,tokenHash:createHash('sha256').update(token).digest('hex'),expiraEm:new Date(now.getTime()+30*86400000)}})
    return `${origin}/${slug}/agendar?de-novo=${encodeURIComponent(token)}`
  }

  async heldEvent(claim: EventClaim, now: Date): Promise<boolean> {
    const row = await this.tx.outboxConsumption.findFirst({
      where: {
        salonId: this.salonId,
        consumerId: CONSUMER_ID,
        eventId: claim.eventId,
        leaseOwner: claim.leaseOwner,
        leaseUntil: { gte: now },
        status: 'PROCESSANDO',
      },
    })
    return Boolean(row)
  }

  async bookingForHook(id: string): Promise<HookBooking | null> {
    const a = await this.tx.agendamento.findFirst({
      where: { id, salonId: this.salonId },
      include: {
        cliente: true,
        profissional: true,
        servico: true,
        salon: true,
      },
    })
    if (!a) return null
    return {
      id: a.id,
      salonId: a.salonId,
      clienteId: a.clienteId,
      profissionalId: a.profissionalId,
      publicActorId: a.publicActorId ?? null,
      status: a.status,
      dataHora: a.dataHora,
      cliente: {
        id: a.cliente.id,
        salonId: a.cliente.salonId,
        nome: a.cliente.nome,
        telefone: a.cliente.telefone ?? '',email:a.cliente.email,optOutEmail:a.cliente.optOutEmail,
        ativo: a.cliente.ativo ?? true,
        optOutComunicacao: a.cliente.optOutComunicacao ?? false,
      },
      profissional: { salonId: a.profissional.salonId },
      servico: { salonId: a.servico.salonId, nome: a.servico.nome },
      salon: {
        timeZone:a.salon.timeZone,
        id: a.salon.id,
        nome: a.salon.nome,
        slug: a.salon.slug,
        cicloRetornoPadraoDias: a.salon.cicloRetornoPadraoDias,
        cooldownPromoDias: a.salon.cooldownPromoDias,
        webhookUrl: a.salon.webhookUrl ?? null,
        webhookSecret: a.salon.webhookSecret ?? null,
      },
    }
  }

  async deliveryAppointment(
    agendamentoId: string,
    sourceEventId: string | null,
  ): Promise<DeliveryAppointmentSnapshot | null> {
    const a = await this.tx.agendamento.findFirst({
      where: { id: agendamentoId, salonId: this.salonId },
    })
    if (!a) return null
    const source = sourceEventId
      ? await this.tx.domainEventOutbox.findFirst({
          where: { salonId: this.salonId, eventId: sourceEventId },
        })
      : null
    return {
      id: a.id,
      clienteId: a.clienteId,
      status: a.status,
      dataHora: a.dataHora,
      sourceEvent: source
        ? {
            eventType: source.eventType,
            payload: source.payload as JsonValue,
            occurredAt: source.occurredAt,
          }
        : null,
    }
  }

  async ofertaEspera(id:string,now:Date){
   const o=await this.tx.listaEspera.findFirst({where:{id,salonId:this.salonId,status:'avisada',reservadoAte:{gt:now},cliente:{salonId:this.salonId,ativo:true}},include:{cliente:{select:{nome:true,telefone:true}},salon:{select:{nome:true,slug:true}}}})
   if(!o?.ofertaToken||!o.inicioOferta)return null
   return {clienteId:o.clienteId,telefone:o.cliente.telefone,nome:o.cliente.nome,inicio:o.inicioOferta,link:`/${o.salon.slug}/agendar?ofertaToken=${o.ofertaToken}`,salonNome:o.salon.nome}
  }

  async modelo(tipo:string,canal:string){return this.tx.modeloMensagem.findUnique({where:{salonId_tipo_canal:{salonId:this.salonId,tipo,canal}},select:{texto:true,ativo:true}})}

  async eligibility(clienteId: string): Promise<EligibilitySnapshot | null> {
    const [customer, salon, appointments, last] = await Promise.all([
      this.tx.cliente.findFirst({
        where: { id: clienteId, salonId: this.salonId },
      }),
      this.tx.salon.findUnique({
        where: { id: this.salonId },
      }),
      this.tx.agendamento.findMany({
        where: { salonId: this.salonId, clienteId },
        select: { dataHora: true, status: true },
      }),
      this.tx.mensagemDisparo.findMany({
        where: {
          salonId: this.salonId,
          clienteId,
          tipo: { in: ['PROMOCAO', 'REATIVACAO','ANIVERSARIO'] },
          OR:[{status:'ENVIADO',enviadoEm:{not:null}},{status:'ABERTA_WHATSAPP',abertaEm:{not:null}}],
        },
        select:{enviadoEm:true,abertaEm:true},
      }),
    ])
    if (!customer || !salon) return null
    return {
      customer: {
        id: customer.id,
        salonId: customer.salonId,
        email:customer.email,optOutEmail:customer.optOutEmail,
        nome: customer.nome,
        telefone: customer.telefone ?? '',
        ativo: customer.ativo ?? true,
        optOutComunicacao: customer.optOutComunicacao ?? false,
      },
      salon: {
        timeZone:salon.timeZone,
        id: salon.id,
        nome: salon.nome,
        slug: salon.slug,
        cicloRetornoPadraoDias: salon.cicloRetornoPadraoDias,
        cooldownPromoDias: salon.cooldownPromoDias,
        webhookUrl: salon.webhookUrl ?? null,
        webhookSecret: salon.webhookSecret ?? null,
      },
      appointments,
      lastPromotionSentAt: last.flatMap(x=>[x.enviadoEm,x.abertaEm]).filter((d):d is Date=>d!==null).sort((a,b)=>b.getTime()-a.getTime())[0]??null,
    }
  }

  async upsertHook(value: PlannedMessage): Promise<void> {
    await this.tx.mensagemDisparo.upsert({
      where: {
        salonId_chaveIdempotencia: {
          salonId: this.salonId,
          chaveIdempotencia: value.chaveIdempotencia,
        },
      },
      create: {
        salonId: this.salonId,
        clienteId: value.clienteId,
        agendamentoId: value.agendamentoId,
        campanhaId: value.campanhaId,
        tipo: value.tipo,
        canal: value.canal,
        telefoneDestino: value.telefoneDestino,
        emailDestino:value.emailDestino??null,
        ...(value.variaveis?{variaveis:value.variaveis}:{}),
        conteudo: value.conteudo,
        waMeUrl: value.waMeUrl,
        nextAttemptAt: value.nextAttemptAt,
        status: value.status,
        motivoStatus: value.motivoStatus,
        chaveIdempotencia: value.chaveIdempotencia,
      },
      update: {},
    })
  }

  async completeEvent(claim: EventClaim, reason: string | null, now: Date): Promise<boolean> {
    const updated = await this.tx.outboxConsumption.updateMany({
      where: {
        salonId: this.salonId,
        consumerId: CONSUMER_ID,
        eventId: claim.eventId,
        leaseOwner: claim.leaseOwner,
        leaseUntil: { gte: now },
        status: 'PROCESSANDO',
      },
      data: {
        status: 'CONCLUIDO',
        reason,
        processedAt: now,
      },
    })
    return updated.count === 1
  }

  async nextDueMessageForUpdate(now: Date): Promise<MessageRecord | { skip: true } | null> {
    const [row] = await this.tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT id FROM mensagens_disparo WHERE salon_id=${this.salonId} AND canal='WEBHOOK' AND resultado_incerto=false
      AND ((status IN ('PENDENTE','FALHOU') AND attempts<5 AND next_attempt_at<=${now}) OR (status='PROCESSANDO' AND lease_until<=${now}))
      ORDER BY created_at,id FOR UPDATE SKIP LOCKED LIMIT 1`)
    if (!row) return null
    const message = await this.tx.mensagemDisparo.findFirstOrThrow({
      where: { id: row.id, salonId: this.salonId },
    })
    if (message.status !== 'PROCESSANDO') return message

    await this.settleMessage({ id: message.id, owner: message.leaseOwner, now }, {
      status: 'FALHOU',
      erroDetalhe: 'RESULTADO_INCERTO_LEASE_VENCIDA',
      resultadoIncerto: true,
      enviadoEm: null,
      nextAttemptAt: null,
    }, { lte: now })
    return { skip: true }
  }

  async lockCustomer(clienteId: string): Promise<void> {
    await this.tx.$queryRaw`SELECT id FROM clientes WHERE id=${clienteId} AND salon_id=${this.salonId} FOR UPDATE`
  }

  async promotionInFlight(
    clienteId: string,
    exceptMessageId: string,
    now: Date,
  ): Promise<boolean> {
    const found = await this.tx.mensagemDisparo.findFirst({
      where: {
        salonId: this.salonId,
        clienteId,
        id: { not: exceptMessageId },
        tipo: { in: ['PROMOCAO', 'REATIVACAO'] },
        status: 'PROCESSANDO',
        leaseUntil: { gt: now },
      },
    })
    return Boolean(found)
  }

  async blockMessage(id: string, reason: string): Promise<void> {
    await this.tx.mensagemDisparo.update({
      where: { id, salonId: this.salonId },
      data: { status: 'BLOQUEADO_REGRA', motivoStatus: reason },
    })
  }

  async useWhatsAppLink(id: string): Promise<void> {
    await this.tx.mensagemDisparo.update({
      where: { id, salonId: this.salonId },
      data: { canal: 'WHATSAPP_LINK', status: 'PENDENTE' },
    })
  }

  async contextoWhatsApp(tipo:string,telefone:string){
    const [integracao,conversa,modelo]=await Promise.all([
      this.tx.integracaoSalao.findFirst({where:{salonId:this.salonId,tipo:'WHATSAPP',status:'ATIVA'},select:{id:true}}),
      this.tx.conversaRobo.findUnique({where:{salonId_telefone:{salonId:this.salonId,telefone}},select:{ultimaEntradaClienteEm:true}}),
      this.tx.modeloMeta.findUnique({where:{salonId_tipoMensagem:{salonId:this.salonId,tipoMensagem:tipo}},select:{nome:true,idioma:true,variaveis:true,aprovado:true}}),
    ])
    return {ativa:!!integracao,ultimaEntrada:conversa?.ultimaEntradaClienteEm??null,modelo}
  }
  async gravarMetadadosWhatsApp(id:string,valor:{categoria:string;modelo:{nome:string;idioma:string;variaveis:string[]}|null}){
    await this.tx.mensagemDisparo.update({where:{id,salonId:this.salonId},data:{categoriaMeta:valor.categoria,modelo:valor.modelo?.nome??null}})
  }

  async acquireMessage(id: string, owner: string, until: Date): Promise<MessageRecord> {
    return this.tx.mensagemDisparo.update({
      where: { id, salonId: this.salonId },
      data: {
        status: 'PROCESSANDO',
        leaseOwner: owner,
        leaseUntil: until,
        attempts: { increment: 1 },
      },
    })
  }

  async finishMessage(lease: MessageLease, value: MessageCompletion): Promise<boolean> {
    return this.settleMessage(lease, value, { gte: lease.now })
  }

  private async settleMessage(
    lease: { id: string; owner: string | null; now: Date },
    value: MessageCompletion,
    leaseUntil: { gte: Date } | { lte: Date },
  ): Promise<boolean> {
    const updated = await this.tx.mensagemDisparo.updateMany({
      where: {
        id: lease.id,
        salonId: this.salonId,
        leaseOwner: lease.owner,
        leaseUntil,
        status: 'PROCESSANDO',
      },
      data: {
        status: value.status,
        ...(value.status === 'ENVIADO' && value.providerMessageId ? { provedorMensagemId: value.providerMessageId } : {}),
        erroDetalhe: value.erroDetalhe,
        resultadoIncerto: value.resultadoIncerto,
        enviadoEm: value.enviadoEm,
        leaseOwner: null,
        leaseUntil: null,
        nextAttemptAt: value.nextAttemptAt,
      },
    })
    if(updated.count===1&&value.status==='ENVIADO'){
      const message=await this.tx.mensagemDisparo.findFirstOrThrow({where:{id:lease.id,salonId:this.salonId},select:{categoriaMeta:true}})
      if(message.categoriaMeta){const marked=await this.tx.mensagemDisparo.updateMany({where:{id:lease.id,salonId:this.salonId,usoContabilizadoEm:null},data:{usoContabilizadoEm:lease.now}});if(marked.count===1){const salon=await this.tx.salon.findUniqueOrThrow({where:{id:this.salonId},select:{timeZone:true}});const mes=communicationCivil(lease.now,salon.timeZone).toISOString().slice(0,7);await this.tx.usoMensagemMensal.upsert({where:{salonId_mes_categoria:{salonId:this.salonId,mes,categoria:message.categoriaMeta}},create:{salonId:this.salonId,mes,categoria:message.categoriaMeta,quantidade:1},update:{quantidade:{increment:1}}})}}
    }
    if (updated.count === 1 && value.status === 'FALHOU') {
      const actor = { salonId: this.salonId, actorId: 'system:comunicacao' }
      const scope = 'mensagem-status'
      const operationId = createHash('sha256').update(JSON.stringify([lease.id, lease.owner])).digest('hex')
      await this.tx.idempotentOperation.create({ data: { salonId: this.salonId, actorId: actor.actorId, operationScope: scope, operationId, requestFingerprint: operationId, result: { registrado: true } } })
      await appendEvents(this.tx, actor, scope, operationId, [{ eventType: 'mensagem.status', schemaVersion: 1, salonId: this.salonId, aggregateType: 'MensagemDisparo', aggregateId: lease.id, occurredAt: lease.now, payload: { salonId: this.salonId, mensagemId: lease.id, status: 'FALHOU' } }])
    }
    return updated.count === 1
  }

  async salon(): Promise<CommunicationSalon | null> {
    const s = await this.tx.salon.findUnique({
      where: { id: this.salonId },
    })
    if (!s) return null
    return {
      timeZone:s.timeZone,
      id: s.id,
      nome: s.nome,
      slug: s.slug,
      cicloRetornoPadraoDias: s.cicloRetornoPadraoDias,
      cooldownPromoDias: s.cooldownPromoDias,
      webhookUrl: s.webhookUrl ?? null,
      webhookSecret: s.webhookSecret ?? null,
    }
  }

  async customers(ids: readonly string[] | null): Promise<CommunicationCustomer[]> {
    const rows = await this.tx.cliente.findMany({
      where: {
        salonId: this.salonId,
        ativo: true,
        nome: { not: 'Bloqueio de Horario' },
        ...(ids ? { id: { in: [...ids] } } : {}),
      },
    })
    return rows.map(c => ({
      id: c.id,
      salonId: c.salonId,
      nome: c.nome,
      telefone: c.telefone ?? '',
      ativo: c.ativo ?? true,
      optOutComunicacao: c.optOutComunicacao ?? false,
    }))
  }

  async createCampaign(nome: string, conteudo: string): Promise<{ id: string }> {
    const created = await this.tx.campanhaComunicacao.create({
      data: { salonId: this.salonId, nome, conteudo },
    })
    return { id: created.id }
  }

  async createMessage(value: PlannedMessage): Promise<MessageRecord> {
    return this.tx.mensagemDisparo.create({
      data: {
        salonId: this.salonId,
        clienteId: value.clienteId,
        agendamentoId: value.agendamentoId,
        campanhaId: value.campanhaId,
        tipo: value.tipo,
        canal: value.canal,
        telefoneDestino: value.telefoneDestino,
        conteudo: value.conteudo,
        waMeUrl: value.waMeUrl,
        nextAttemptAt: value.nextAttemptAt,
        status: value.status,
        motivoStatus: value.motivoStatus,
        chaveIdempotencia: value.chaveIdempotencia,
      },
    })
  }

  async reminderCandidates(
    startExclusive: Date,
    endInclusive: Date,
  ): Promise<ReminderCandidate[]> {
    const salon=await this.tx.salon.findUniqueOrThrow({where:{id:this.salonId},select:{timeZone:true}})
    const appointments = await this.tx.agendamento.findMany({
      where: {
        salonId: this.salonId,
        status: { in: ['agendado', 'confirmado', 'em_andamento', 'em_atendimento'] },
        dataHora: { gt: communicationCivil(startExclusive,salon.timeZone), lte: communicationCivil(endInclusive,salon.timeZone) },
      },
    })
    const candidates: ReminderCandidate[] = []
    for (const a of appointments) {
      const source = await this.tx.domainEventOutbox.findFirst({
        where: {
          salonId: this.salonId,
          aggregateId: a.id,
          eventType: { in: ['agendamento.criado', 'agendamento.alterado'] },
        },
        orderBy: [{ createdAt: 'desc' }, { eventId: 'desc' }],
      })
      candidates.push({
        id: a.id,
        clienteId: a.clienteId,
        profissionalId: a.profissionalId,
        dataHora: a.dataHora,
        createdAt: a.createdAt,
        latestSourceEventId: source?.eventId ?? null,
      })
    }
    return candidates
  }

  async hasReminderOccurrence(
    agendamentoId: string,
    sourceOccurrenceId: string,
  ): Promise<boolean> {
    const found = await this.tx.domainEventOutbox.findFirst({
      where: {
        salonId: this.salonId,
        aggregateId: agendamentoId,
        eventType: 'agendamento.lembrete',
        payload: { path: ['sourceOccurrenceId'], equals: sourceOccurrenceId },
      },
    })
    return Boolean(found)
  }
}

export class PrismaComunicacaoCommandsFactory implements IComunicacaoCommandsFactory {
  constructor(private readonly client: PrismaClient = db) {}

  forSalon(salonId: string): IDurableOperation<ComunicacaoTx> & IUnitOfWork<ComunicacaoTx> {
    if (!salonId) throw new Error('salonId obrigatorio')
    return new PrismaOperationRunner(this.client, tx => new PrismaComunicacaoTx(tx, salonId))
  }
}
