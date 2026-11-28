import { validarOfertaEspera } from '../queries/oferta-espera'
import { validarPrazoLink, validarSlotV3 } from '../queries/regras-publicas-v3'
import { duracaoTotalAgendamento } from '@/lib/agenda-duration'
import { assertActiveIdentity } from '@/modules/identidade'
import { brazilPhone } from '@/modules/clientes'
import type {
  Clock,
  DomainEventDraft,
  DurableCommand,
  JsonValue,
} from '@/shared/application/ports/IDurableOperation'
import {
  formatHoraAgendamento,
  getDayBoundsUTC,
  minutosDoDia,
  parseLocalDateTime,
} from '@/shared/civil-time/agenda-time'
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '@/shared/errors/domain-errors'
import { bookingGrant, customerGrant, novoCodigoCurto, hashCodigoCurto } from '@/shared/http/public-booking'
import {
  agendaBlockedReceiptCodec,
  agendaChangedReceiptCodec,
  agendaCreatedReceiptCodec,
  assertMutable,
} from '../../domain/AgendamentoStatusMachine'
import { temSobreposicao } from '../../domain/DisponibilidadeEngine'
import type {
  AgendaTx,
  BookingExtra,
  IAgendaCommandsFactory,
  IBookingAccessTokens,
  StoredBooking,
} from '../ports/AgendaTx'
import type {
  AgendaActor,
  AgendaBlockCommand,
  AgendaBlockInput,
  AgendaBlocked,
  AgendaChangeInput,
  AgendaChanged,
  AgendaCreateInput,
  AgendaCreated,
  IAgendaRepository,
} from '../ports/IAgendaRepository'

const systemClock: Clock = {
  now: () => new Date(),
}

const defaultAccessTokens: IBookingAccessTokens = {
  create: (actorId, salonId, bookingId) => bookingGrant(actorId, salonId, bookingId),
  createCustomerGrant: customerGrant,
}

function sanitizeJsonInput(input: Record<string, unknown>): Record<string, JsonValue> {
  const out: Record<string, JsonValue> = {}
  for (const [k, v] of Object.entries(input)) {
    if (v === undefined) continue
    if (Array.isArray(v)) {
      out[k] = v.filter(item => item !== undefined) as JsonValue
    } else {
      out[k] = v as JsonValue
    }
  }
  return out
}

function buildCommand(
  actor: AgendaActor,
  scope: string,
  operationId: string,
  input: object,
): DurableCommand {
  return {
    salonId: actor.salonId,
    actorId: actor.actorId,
    operationScope: scope,
    operationId,
    input: sanitizeJsonInput(input as Record<string, unknown>),
  }
}

async function assertCurrentActor(tx: AgendaTx, actor: AgendaActor): Promise<void> {
  if (actor.role === 'public') return
  if (actor.role === 'bot') {
    if (!actor.botKeyHash || !actor.telefoneConversa || !tx.botAuthorized || !await tx.botAuthorized(actor.botKeyHash,actor.telefoneConversa,new Date())) throw new ForbiddenError('Integração ou conversa indisponível')
    return
  }
  const userId = actor.actorId.startsWith('user:') ? actor.actorId.slice(5) : actor.actorId
  const snapshot = await tx.activeIdentity(userId)
  assertActiveIdentity(
    {
      userId,
      salonId: actor.salonId,
      role: actor.role,
      profissionalId: actor.profissionalId ?? null,
    },
    snapshot,
  )
}

async function assertOwnedBooking(
  tx: AgendaTx,
  actor: AgendaActor,
  id: string,
): Promise<StoredBooking> {
  await assertCurrentActor(tx, actor)
  const a = await tx.loadBooking(id)
  if (!a) throw new NotFoundError('Agendamento nao encontrado')
  if(actor.role==='bot' && (!actor.telefoneConversa || brazilPhone(a.cliente.telefone)!==actor.telefoneConversa)) throw new NotFoundError('Agendamento nao encontrado')
  if (actor.role === 'profissional' && a.profissionalId !== actor.profissionalId) {
    throw new ForbiddenError('Acesso negado: profissional so pode operar agendamento proprio')
  }
  if (
    actor.role === 'public' &&
    (a.publicActorId !== actor.actorId || actor.bookingId !== a.id)
  ) {
    throw new ForbiddenError('Autorização pública revogada ou pertence a outro ator')
  }
  if ([a.servico, a.profissional, a.cliente].some(row => row.salonId !== actor.salonId)) {
    throw new ForbiddenError('Relacionamento fora do salão')
  }
  return a
}

async function assertAvailableSlot(
  tx: AgendaTx,
  profissionalId: string,
  date: Date,
  duration: number,
  ignoreId?: string,
  oferta?:{servicoId:string;ofertaToken?:string},
  now=new Date(),
): Promise<void> {
  const { start, end } = getDayBoundsUTC(date.toISOString().slice(0, 10))
  const salon = await tx.loadOpeningHours()
  if(tx.slotRules) validarSlotV3(date.toISOString(),duration,await tx.slotRules(profissionalId,date.toISOString().slice(0,10)),new Date(),false)
  const begin = minutosDoDia(date)
  const finish = begin + duration
  if (
    !Number.isInteger(duration) ||
    duration < 1 ||
    finish > 1440 ||
    (!tx.slotRules && (begin < salon.horaAbertura || finish > salon.horaFechamento))
  ) {
    throw new ValidationError('Horario fora do expediente')
  }
  if(tx.reservasEspera) validarOfertaEspera(await tx.reservasEspera(date.toISOString().slice(0,10),now),{profissionalId,inicio:date.toISOString().slice(0,16),duracaoMin:duration,...oferta},now)
  const rows = await tx.occupied(profissionalId, start, end, ignoreId)
  if (
    rows.some(a =>
      temSobreposicao(
        begin,
        finish,
        minutosDoDia(a.dataHora),
        minutosDoDia(a.dataHora) + duracaoTotalAgendamento(a),
      ),
    )
  ) {
    throw new ConflictError('Horario indisponivel: conflito de horario')
  }
}

function buildChangedEvent(
  actor: AgendaActor,
  a: { id: string; clienteId: string; profissionalId: string },
  reason: 'reagendado' | 'cancelado',
  occurredAt: Date,
  date?: Date,
  profissionalIdAnterior?: string,
): DomainEventDraft {
  return {
    salonId: actor.salonId,
    aggregateType: 'Agendamento',
    aggregateId: a.id,
    eventType: 'agendamento.alterado',
    schemaVersion: 1,
    occurredAt,
    payload: {
      salonId: actor.salonId,
      agendamentoId: a.id,
      clienteId: a.clienteId,
      profissionalId: a.profissionalId,
      ...(profissionalIdAnterior ? { profissionalIdAnterior } : {}),
      motivo: reason,
      ...(date ? { novaDataHoraIso: date.toISOString() } : {}),
    },
  }
}

export class CriarReservaUseCase {
  constructor(
    private readonly commandsFactory: IAgendaCommandsFactory,
    private readonly tokens: IBookingAccessTokens = defaultAccessTokens,
    private readonly clock: Clock = systemClock,
  ) {}

  async execute(
    actor: AgendaActor,
    input: AgendaCreateInput,
    operationId: string,
    onCommitted?: () => void,
  ): Promise<AgendaCreated> {
    const date = parseLocalDateTime(input.dataHora)
    if(actor.role==='bot' && (!actor.telefoneConversa || brazilPhone(input.clienteTelefone)!==actor.telefoneConversa || input.clienteId)) throw new ForbiddenError('Telefone da conversa inválido')
    if(input.origem!==undefined && !['instagram','indicacao','google','passou_na_frente','outro',...(actor.role==='bot'?['robo']:[])].includes(input.origem)) throw new ValidationError('Origem inválida')
    const runner = this.commandsFactory.forActor(actor)
    const command = buildCommand(actor, 'agenda:create', operationId, input)

    return runner.execute(command, agendaCreatedReceiptCodec, {
      onCommitted,
      authorize: async tx => {
        await assertCurrentActor(tx, actor)
        if (!(await tx.salonExists())) throw new NotFoundError('Salao nao encontrado')
        if (actor.role === 'public' || actor.role === 'bot') {
          const replay = await tx.findCreateReplayBinding(operationId)
          if (replay.receiptExists) {
            if (
              replay.storedActorId !== actor.actorId ||
              !replay.bookingId ||
              replay.currentPublicActorId !== actor.actorId
            ) {
              throw new ForbiddenError(
                'Autorização pública revogada ou pertence a outro ator',
              )
            }
          }
        }
      },
      mutate: async tx => {
        const professional = await tx.activeProfessional(input.profissionalId)
        const service = await tx.activeService(input.servicoId)
        if (!professional || !service) {
          throw new ValidationError('Profissional ou servico nao encontrado')
        }
        const extras: BookingExtra[] = []
        for (const extraId of new Set<string>(input.upsellIds ?? [])) {
          const e = service.upsells.find(u => u.adicional.id === extraId)?.adicional
          if (!e || !e.ativo || e.salonId !== actor.salonId) {
            throw new NotFoundError('Adicional nao encontrado')
          }
          extras.push(e)
        }
        const duration =
          service.duracaoMinutos + extras.reduce((sum, e) => sum + e.duracaoMinutos, 0)
        if ((actor.role==='public'||actor.role==='bot') && tx.professionalCanDoService && !await tx.professionalCanDoService(professional.id,service.id)) throw new ValidationError('Profissional não habilitada','PROFISSIONAL_NAO_HABILITADA')
        if(tx.slotRules) validarSlotV3(input.dataHora,duration,await tx.slotRules(professional.id,input.dataHora.slice(0,10)),this.clock.now(),actor.role==='public'||actor.role==='bot')
        await assertAvailableSlot(tx, professional.id, date, duration,undefined,{servicoId:service.id,ofertaToken:input.ofertaToken},this.clock.now())

        let customerCreated = false
        let customer =
          actor.role !== 'public' && actor.role !== 'bot' && input.clienteId
            ? await tx.activeCustomer(input.clienteId)
            : actor.role === 'public' && input.clienteVerificadoId
              ? await tx.activeCustomer(input.clienteVerificadoId)
              : null
        if (actor.role !== 'public' && actor.role !== 'bot' && input.clienteId && !customer) {
          throw new NotFoundError('Cliente nao encontrado')
        }
        if (actor.role === 'public' && input.clienteVerificadoId && !customer) {
          throw new NotFoundError('Cliente nao encontrado')
        }
        if (!customer) {
          if (!String(input.clienteNome ?? '').trim()) {
            throw new ValidationError('clienteNome obrigatorio')
          }
          const phone = String(input.clienteTelefone ?? '').replace(/\D/g, '')
          if (phone) {
            if(actor.role==='bot'&&!tx.activeCustomerByE164)throw new ForbiddenError('Validação de telefone indisponível')
            customer = actor.role==='bot' ? await tx.activeCustomerByE164!(actor.telefoneConversa!) : await tx.activeCustomerByPhone(phone)
          }
          if (!customer) {
            customer = await tx.createCustomer(String(input.clienteNome).trim(), phone)
            customerCreated = true
          }
        }

        const a = await tx.createBooking({
          clienteId: customer.id,
          profissionalId: professional.id,
          servicoId: service.id,
          dataHora: date,
          status: 'agendado',
          publicActorId: actor.role === 'public' || actor.role==='bot' ? actor.actorId : null,
          ...(actor.role === 'bot' ? {origem:'robo'} : actor.role === 'public' && input.origem ? {origem:input.origem} : {}),
          ...(actor.role !== 'public' && actor.role !== 'bot' ? { origem: actor.role === 'profissional' ? 'profissional' : 'balcao', criadoPorUsuarioId: actor.actorId.replace(/^user:/, '') } : {}),
        })
        for (const extra of extras) {
          await tx.linkExtra(a.id, extra.id, professional.id)
        }

        await tx.garantirEspera?.(customer.id,service.id,professional.id,date,this.clock.now(),input.ofertaToken)
        const priceCentavos = Math.round(
          (service.precoBase + extras.reduce((sum, e) => sum + e.preco, 0)) * 100,
        )
        const accessToken =
          actor.role === 'public'
            ? await this.tokens.create(actor.actorId, actor.salonId, a.id)
            : undefined
        const codigoCurto=actor.role==='public' && tx.saveShortLink ? novoCodigoCurto() : undefined
        if(codigoCurto) await tx.saveShortLink!(a.id,actor.actorId,hashCodigoCurto(codigoCurto),new Date(this.clock.now().getTime()+7*86400000))

        const result: AgendaCreated = {
          id: a.id,
          horario: formatHoraAgendamento(date),
          cliente: actor.role==='public' ? String(input.clienteNome).trim() : customer.nome,
          profissional: professional.nome,
          servico: service.nome,
          upsells: extras.map(e => e.nome),
          status: 'agendado',
          precoCentavos: priceCentavos,
          preco: priceCentavos / 100,
          duracaoTotal: duration,
          ...(accessToken !== undefined ? { accessToken } : {}),
          ...(codigoCurto !== undefined ? {codigoCurto} : {}),
          ...(actor.role === 'public' && customerCreated && this.tokens.createCustomerGrant ? {grantPerfil:await this.tokens.createCustomerGrant(actor.salonId,customer.id)} : {}),
        }

        const events: readonly DomainEventDraft[] = [
          {
            salonId: actor.salonId,
            aggregateType: 'Agendamento',
            aggregateId: a.id,
            eventType: 'agendamento.criado',
            schemaVersion: 1,
            occurredAt: this.clock.now(),
            payload: {
              salonId: actor.salonId,
              agendamentoId: a.id,
              clienteId: customer.id,
              profissionalId: professional.id,
              servicoId: service.id,
              dataHoraIso: date.toISOString(),
              valorEstimado: priceCentavos,
            },
          },
        ]

        return { result, events }
      },
    })
  }
}

export class AlterarReservaUseCase {
  constructor(
    private readonly commandsFactory: IAgendaCommandsFactory,
    private readonly clock: Clock = systemClock,
  ) {}

  async execute(
    actor: AgendaActor,
    action: 'reagendar' | 'cancelar' | 'no-show' | 'adicional',
    input: AgendaChangeInput,
    operationId: string,
  ): Promise<AgendaChanged> {
    const runner = this.commandsFactory.forActor(actor)
    const command = buildCommand(
      actor,
      `agenda:${action}:${input.agendamentoId}`,
      operationId,
      input,
    )

    return runner.execute(command, agendaChangedReceiptCodec, {
      authorize: async tx => {
        await assertOwnedBooking(tx, actor, input.agendamentoId)
      },
      mutate: async tx => {
        const a = await assertOwnedBooking(tx, actor, input.agendamentoId)
        assertMutable(a.status)
        if((actor.role==='public'||actor.role==='bot') && tx.publicPolicy && (action==='cancelar'||action==='reagendar')) {
          const policy=await tx.publicPolicy()
          try {validarPrazoLink(a.dataHora.toISOString(),policy,this.clock.now())} catch(error) {if(error instanceof ConflictError) Object.assign(error,{contatoSalao:policy.contatoSalao});throw error}
        }

        if (action === 'reagendar') {
          const date = parseLocalDateTime(
            input.novaDataHora ?? `${input.novaData}T${input.novaHora}:00`,
          )
          const novaProfissionalId = input.profissionalId ?? a.profissionalId
          const trocouProfissional = novaProfissionalId !== a.profissionalId
          if (trocouProfissional) {
            if (actor.role !== 'gestor' && actor.role !== 'recepcionista') throw new ForbiddenError('Troca de profissional exclusiva do balcao')
            const profissional = await tx.activeProfessional(novaProfissionalId)
            if (!profissional || !await tx.professionalCanDoService?.(novaProfissionalId, a.servicoId)) throw new ValidationError('Profissional nao habilitada para o servico', 'PROFISSIONAL_NAO_HABILITADA')
          }
          const same =
            !trocouProfissional && a.dataHora.getTime() === date.getTime() &&
            (input.observacoes === undefined || a.observacoes === String(input.observacoes))
          if (same) {
            return {
              result: { ok: true, status: a.status, dataHoraIso: date.toISOString() },
              events: [],
            }
          }
          if(tx.slotRules) validarSlotV3(date.toISOString(),duracaoTotalAgendamento(a),await tx.slotRules(novaProfissionalId,date.toISOString().slice(0,10)),this.clock.now(),actor.role==='public'||actor.role==='bot')
          await assertAvailableSlot(
            tx,
            novaProfissionalId,
            date,
            duracaoTotalAgendamento(a),
            a.id,
          )
          await tx.changeBooking(a.id, {
            dataHora: date,
            ...(trocouProfissional ? { profissionalId:novaProfissionalId } : {}),
            ...(input.observacoes !== undefined
              ? { observacoes: String(input.observacoes) }
              : {}),
          })
          return {
            result: { ok: true, status: a.status, dataHoraIso: date.toISOString() },
            events: [buildChangedEvent(actor, { ...a, profissionalId:novaProfissionalId }, 'reagendado', this.clock.now(), date, trocouProfissional ? a.profissionalId : undefined)],
          }
        }

        if (action === 'adicional') {
          const extra = input.adicionalId
            ? await tx.linkedActiveExtra(a.servicoId, input.adicionalId)
            : null
          if (!extra) throw new NotFoundError('Adicional nao encontrado')
          if (a.adicionais.some(e => e.adicionalId === extra.id)) {
            return { result: { ok: true }, events: [] }
          }
          await assertAvailableSlot(
            tx,
            a.profissionalId,
            a.dataHora,
            duracaoTotalAgendamento(a) + extra.duracaoMinutos,
            a.id,
          )
          await tx.linkExtra(a.id, extra.id, a.profissionalId)
          return {
            result: { ok: true },
            events: [buildChangedEvent(actor, a, 'reagendado', this.clock.now(), a.dataHora)],
          }
        }

        const statusAnterior = a.status
        const status = action === 'cancelar' ? 'cancelado' : 'nao_compareceu'
        await tx.changeBooking(a.id, { status, ...(action==='cancelar' && input.motivo!==undefined ? {motivoCancelamento:input.motivo} : {}), ...(action === 'no-show' ? { noShowMarcadoPor: actor.actorId.replace(/^user:/, '') } : {}) })
        return {
          result: { ok: true, status },
          events:
            action === 'cancelar'
              ? [buildChangedEvent(actor, a, 'cancelado', this.clock.now())]
              : [{ eventType:'agendamento.nao-compareceu', schemaVersion:1, salonId:actor.salonId, aggregateType:'Agendamento', aggregateId:a.id, occurredAt:this.clock.now(), payload:{salonId:actor.salonId,agendamentoId:a.id,profissionalId:a.profissionalId,acao:'marcado',statusAnterior,usuarioId:actor.actorId.replace(/^user:/,'')} }],
        }
      },
    })
  }
}

export class BloquearHorarioUseCase {
  constructor(private readonly commandsFactory: IAgendaCommandsFactory) {}

  async block(
    actor: AgendaActor,
    input: AgendaBlockCommand,
    operationId: string,
  ): Promise<AgendaBlocked> {
    const date = parseLocalDateTime(input.dataHora ?? `${input.data}T${input.horaInicio}:00`)
    const runner = this.commandsFactory.forActor(actor)
    const command = buildCommand(actor, 'agenda:block', operationId, input)

    return runner.execute(command, agendaBlockedReceiptCodec, {
      authorize: async tx => {
        await assertCurrentActor(tx, actor)
        if (!(await tx.activeProfessional(input.profissionalId))) {
          throw new NotFoundError('Profissional nao encontrado')
        }
      },
      mutate: async tx => {
        await assertAvailableSlot(tx, input.profissionalId, date, input.duracaoMinutos)
        const service = await tx.firstActiveService()
        if (!service) throw new ValidationError('Nenhum servico cadastrado no salao')
        let customer = await tx.blockCustomer()
        if (!customer) {
          customer = await tx.createCustomer('Bloqueio de Horario', '00000000000')
        }
        const a = await tx.createBooking({
          clienteId: customer.id,
          profissionalId: input.profissionalId,
          servicoId: service.id,
          dataHora: date,
          status: 'bloqueado',
          publicActorId: null,
          duracaoMinutos: input.duracaoMinutos,
          observacoes: input.motivo ?? 'Bloqueio de Horario',
        })
        return {
          result: {
            ok: true,
            bloqueio: {
              id: a.id,
              profissionalId: input.profissionalId,
              horario: formatHoraAgendamento(date),
              data: date.toISOString().slice(0, 10),
              motivo: a.observacoes,
              status: 'bloqueado',
            },
          },
          events: [],
        }
      },
    })
  }

  async unblock(actor: AgendaActor, id: string, operationId: string): Promise<{ ok: boolean }> {
    const runner = this.commandsFactory.forActor(actor)
    const command = buildCommand(actor, `agenda:unblock:${id}`, operationId, { id })

    return runner.execute(command, agendaChangedReceiptCodec, {
      authorize: async tx => {
        await assertOwnedBooking(tx, actor, id)
      },
      mutate: async tx => {
        const a = await assertOwnedBooking(tx, actor, id)
        if (a.status !== 'bloqueado') throw new ValidationError('Não é bloqueio')
        await tx.changeBooking(id, { status: 'cancelado' })
        return { result: { ok: true }, events: [] }
      },
    })
  }
}

export class AgendaUseCases {
  constructor(
    private readonly repo: IAgendaRepository,
    private readonly commandsFactory?: IAgendaCommandsFactory,
    private readonly tokens: IBookingAccessTokens = defaultAccessTokens,
    private readonly clock: Clock = systemClock,
  ) {}

  private getFactory(): IAgendaCommandsFactory | undefined {
    if (this.commandsFactory) return this.commandsFactory
    if (this.repo.forActor) return { forActor: this.repo.forActor.bind(this.repo) }
    return undefined
  }

  create(actor: AgendaActor, input: AgendaCreateInput, id: string, onCommitted?: () => void): Promise<AgendaCreated> {
    if (actor.role === 'profissional' && (!actor.profissionalId || input.profissionalId !== actor.profissionalId)) {
      throw new ForbiddenError('Profissional so pode marcar na propria agenda')
    }
    if (input.clienteNovo) {
      if (!input.clienteNovo.nome?.trim() || !input.clienteNovo.telefone?.trim()) throw new ValidationError('Nome e telefone obrigatorios')
      input = { ...input, clienteNome: input.clienteNovo.nome, clienteTelefone: input.clienteNovo.telefone }
    }
    if (
      !input.profissionalId ||
      !input.servicoId ||
      !input.dataHora ||
      (!input.clienteId && !input.clienteNome)
    ) {
      throw new ValidationError(
        'profissionalId, servicoId, dataHora e clienteId ou clienteNome sao obrigatorios',
      )
    }
    parseLocalDateTime(input.dataHora)
    const factory = this.getFactory()
    if (factory) {
      return new CriarReservaUseCase(factory, this.tokens, this.clock).execute(actor, input, id, onCommitted)
    }
    return this.repo.create(actor, input, id)
  }

  change(
    actor: AgendaActor,
    action: 'reagendar' | 'cancelar' | 'no-show' | 'adicional',
    input: AgendaChangeInput,
    id: string,
  ): Promise<AgendaChanged> {
    if (!input.agendamentoId) throw new ValidationError('agendamentoId obrigatorio')
    if ((action === 'adicional' && actor.role !== 'gestor') || (action === 'no-show' && (actor.role === 'public'||actor.role==='bot'))) {
      throw new ForbiddenError('Operação exclusiva da gestora')
    }
    if (action === 'reagendar' && actor.role === 'profissional') {
      throw new ForbiddenError('Reagendamento administrativo exclusivo da gestora')
    }
    if (action === 'reagendar') {
      parseLocalDateTime(input.novaDataHora ?? `${input.novaData}T${input.novaHora}:00`)
    }
    const factory = this.getFactory()
    if (factory) {
      return new AlterarReservaUseCase(factory, this.clock).execute(actor, action, input, id)
    }
    return this.repo.change(actor, action, input, id)
  }

  block(actor: AgendaActor, input: AgendaBlockInput, id: string): Promise<AgendaBlocked> {
    if (actor.role === 'public'||actor.role==='bot') throw new ForbiddenError('Operação privada')
    const professional =
      actor.role === 'profissional' ? actor.profissionalId : input.profissionalId
    if (!professional) throw new ValidationError('profissionalId obrigatorio')
    const duration = Number(input.duracaoMinutos ?? 60)
    if (!Number.isInteger(duration) || duration < 1 || duration > 1440) {
      throw new ValidationError('duracaoMinutos deve ser um inteiro entre 1 e 1440')
    }
    const commandInput: AgendaBlockCommand = {
      ...input,
      profissionalId: professional,
      duracaoMinutos: duration,
    }
    const factory = this.getFactory()
    if (factory) {
      return new BloquearHorarioUseCase(factory).block(actor, commandInput, id)
    }
    return this.repo.block(actor, commandInput, id)
  }

  unblock(actor: AgendaActor, id: string, op: string): Promise<{ ok: boolean }> {
    if (actor.role === 'public'||actor.role==='bot') throw new ForbiddenError('Operação privada')
    const factory = this.getFactory()
    if (factory) {
      return new BloquearHorarioUseCase(factory).unblock(actor, id, op)
    }
    return this.repo.unblock(actor, id, op)
  }
}
