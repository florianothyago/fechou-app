import { ConflictError } from '@/shared/errors/domain-errors'
import { brazilPhone } from '@/modules/clientes'
import { validarOfertaEspera } from '../application/queries/oferta-espera'
import { type Prisma, type PrismaClient } from '@prisma/client'
import { OCCUPIED_APPOINTMENT_STATUSES } from '@/lib/agenda-status'
import { db } from '@/lib/db'
import type { ActiveIdentitySnapshot } from '@/modules/identidade'
import type { IDurableOperation } from '@/shared/application/ports/IDurableOperation'
import { PrismaOperationRunner } from '@/shared/events/transactional-outbox'
import { bookingGrant } from '@/shared/http/public-booking'
import type {
  AgendaTx,
  BookingExtra,
  BookingParty,
  BookingService,
  CreateBookingRow,
  IAgendaCommandsFactory,
  IBookingAccessTokens,
  OccupiedBooking,
  ReplayCreateBinding,
  StoredBooking,
} from '../application/ports/AgendaTx'
import type { AgendaActor } from '../application/ports/IAgendaRepository'

export class LocalBookingAccessTokens implements IBookingAccessTokens {
  create(actorId: string, salonId: string, bookingId: string): Promise<string> {
    return bookingGrant(actorId, salonId, bookingId)
  }
}

export class PrismaAgendaTx implements AgendaTx {
  constructor(
    private readonly tx: Prisma.TransactionClient,
    private readonly actor: AgendaActor,
  ) {}

  private get salonId(): string {
    return this.actor.salonId
  }

  async activeIdentity(userId: string): Promise<ActiveIdentitySnapshot | null> {
    const userDelegate = (this.tx as unknown as { usuario?: Prisma.TransactionClient['usuario'] }).usuario
    if (!userDelegate?.findUnique) {
      return {
        userId,
        salonId: this.salonId,
        papel: this.actor.role,
        profissionalId: this.actor.profissionalId ?? null,
        professionalSalonId: this.actor.profissionalId ? this.salonId : null,
        professionalActive: this.actor.profissionalId ? true : null,
      }
    }
    const user = await userDelegate.findUnique({
      where: { id: userId, salonId: this.salonId },
      select: {
        id: true,
        salonId: true,
        profissionalId: true,
        papel: true,
        profissional: { select: { salonId: true, ativo: true } },
      },
    })
    if (!user) return null
    return {
      userId: user.id,
      salonId: user.salonId,
      papel: user.papel,
      profissionalId: user.profissionalId ?? null,
      professionalSalonId: user.profissional?.salonId ?? null,
      professionalActive: user.profissional?.ativo ?? null,
    }
  }

  async salonExists(): Promise<boolean> {
    const salon = await this.tx.salon.findUnique({
      where: { id: this.salonId },
    })
    return Boolean(salon)
  }

  async loadOpeningHours(): Promise<{ horaAbertura: number; horaFechamento: number }> {
    const salon = await this.tx.salon.findUniqueOrThrow({
      where: { id: this.salonId },
    })
    return {
      horaAbertura: salon.horaAbertura,
      horaFechamento: salon.horaFechamento,
    }
  }

  async loadBooking(id: string): Promise<StoredBooking | null> {
    const a = await this.tx.agendamento.findFirst({
      where: { id, salonId: this.salonId },
      include: {
        servico: true,
        profissional: true,
        cliente: true,
        adicionais: { include: { adicional: true } },
      },
    })
    if (!a) return null
    return {
      id: a.id,
      salonId: a.salonId,
      clienteId: a.clienteId,
      profissionalId: a.profissionalId,
      servicoId: a.servicoId,
      dataHora: a.dataHora,
      duracaoMinutos: a.duracaoMinutos ?? null,
      status: a.status,
      observacoes: a.observacoes ?? null,
      publicActorId: a.publicActorId ?? null,
      confirmadoEm:a.confirmadoEm,
      chegadaEm: a.chegadaEm ?? null,
      iniciadoEm: a.iniciadoEm ?? null,
      cliente: {
        id: a.cliente.id,
        salonId: a.cliente.salonId,
        nome: a.cliente.nome,
        telefone: a.cliente.telefone ?? '',
        ativo: a.cliente.ativo ?? true,
      },
      profissional: {
        id: a.profissional.id,
        salonId: a.profissional.salonId,
        nome: a.profissional.nome,
        ativo: a.profissional.ativo ?? true,
      },
      servico: {
        id: a.servico.id,
        salonId: a.servico.salonId,
        nome: a.servico.nome,
        ativo: a.servico.ativo ?? true,
        precoBase: a.servico.precoBase,
        duracaoMinutos: a.servico.duracaoMinutos,
        upsells: [],
      },
      adicionais: a.adicionais.map(extra => ({
        adicionalId: extra.adicionalId,
        adicional: {
          id: extra.adicional.id,
          salonId: extra.adicional.salonId,
          nome: extra.adicional.nome,
          ativo: extra.adicional.ativo ?? true,
          preco: extra.adicional.preco,
          duracaoMinutos: extra.adicional.duracaoMinutos,
        },
      })),
    }
  }

  async saveShortLink(agendamentoId:string,actorId:string,codigoHash:string,expiraEm:Date) {
    await this.tx.linkReservaCurta.create({data:{salonId:this.salonId,agendamentoId,actorId,codigoHash,expiraEm}})
  }

  async professionalCanDoService(profissionalId: string, servicoId: string): Promise<boolean> {
    const regra=await this.tx.reguaComissao.findFirst({where:{OR:[{servicoId,servico:{salonId:this.salonId},OR:[{salonId:this.salonId},{salonId:null}]},{salonId:this.salonId,servicos:{some:{salonId:this.salonId,servicoId}}}]},select:{id:true}})
    return Boolean(await this.tx.profissionalServico.findFirst({ where:{salonId:this.salonId,profissionalId,servicoId,profissional:{salonId:this.salonId,ativo:true,OR:[{tipoVinculo:'sublocada'},...(regra?[{geraFinanceiro:true}]:[])]},servico:{salonId:this.salonId,ativo:true}},select:{servicoId:true} }))
  }

  async publicPolicy() {
    const s=await this.tx.salon.findUniqueOrThrow({where:{id:this.salonId}})
    const d=s.whatsapp?.replace(/\D/g,'')??''
    return {timeZone:s.timeZone,limiteCancelamentoLinkMin:s.limiteCancelamentoLinkMin,contatoSalao:d?`https://wa.me/${d.startsWith('55')&&d.length>=12?d:'55'+d}`:''}
  }
  async slotRules(profissionalId:string,data:string) {
    const [s,horarios,feriado,escala,ausencia]=await Promise.all([
      this.tx.salon.findUniqueOrThrow({where:{id:this.salonId}}),
      this.tx.horarioFuncionamento.findMany({where:{salonId:this.salonId}}),
      this.tx.feriado.findFirst({where:{salonId:this.salonId,data}}),
      this.tx.escalaProfissional.findMany({where:{salonId:this.salonId,profissionalId}}),
      this.tx.ausenciaProfissional.findFirst({where:{salonId:this.salonId,profissionalId,inicio:{lte:data},fim:{gte:data}},select:{id:true}}),
    ])
    const dia=new Date(`${data}T00:00:00Z`).getUTCDay()
    return {ausente:!!ausencia,timeZone:s.timeZone,janelaReservaDias:s.janelaReservaDias,antecedenciaReservaMin:s.antecedenciaReservaMin,limiteCancelamentoLinkMin:s.limiteCancelamentoLinkMin,funcionamento:horarios.length?horarios.find(h=>h.diaSemana===dia)??null:{abreMin:s.horaAbertura,fechaMin:s.horaFechamento},feriado,escala}
  }

  async activeProfessional(id: string): Promise<BookingParty | null> {
    const p = await this.tx.profissional.findFirst({
      where: { id, salonId: this.salonId, ativo: true },
    })
    if (!p) return null
    return {
      id: p.id,
      salonId: p.salonId,
      nome: p.nome,
      ativo: p.ativo ?? true,
    }
  }

  async activeService(id: string): Promise<BookingService | null> {
    const s = await this.tx.servico.findFirst({
      where: { id, salonId: this.salonId, ativo: true },
      include: { upsells: { include: { adicional: true } } },
    })
    if (!s) return null
    return {
      id: s.id,
      salonId: s.salonId,
      nome: s.nome,
      ativo: s.ativo ?? true,
      precoBase: s.precoBase,
      duracaoMinutos: s.duracaoMinutos,
      upsells: (s.upsells ?? []).map(u => ({
        adicional: {
          id: u.adicional.id,
          salonId: u.adicional.salonId,
          nome: u.adicional.nome,
          ativo: u.adicional.ativo ?? true,
          preco: u.adicional.preco,
          duracaoMinutos: u.adicional.duracaoMinutos,
        },
      })),
    }
  }

  async linkedActiveExtra(servicoId: string, adicionalId: string): Promise<BookingExtra | null> {
    const extra = await this.tx.adicional.findFirst({
      where: {
        id: adicionalId,
        salonId: this.salonId,
        ativo: true,
        servicosVinculados: { some: { servicoId } },
      },
    })
    if (!extra) return null
    return {
      id: extra.id,
      salonId: extra.salonId,
      nome: extra.nome,
      ativo: extra.ativo ?? true,
      preco: extra.preco,
      duracaoMinutos: extra.duracaoMinutos,
    }
  }

  async activeCustomer(id: string): Promise<(BookingParty & { telefone: string }) | null> {
    const c = await this.tx.cliente.findFirst({
      where: { id, salonId: this.salonId, ativo: true },
    })
    if (!c) return null
    return {
      id: c.id,
      salonId: c.salonId,
      nome: c.nome,
      telefone: c.telefone ?? '',
      ativo: c.ativo ?? true,
    }
  }

  async activeCustomerByPhone(phone: string): Promise<(BookingParty & { telefone: string }) | null> {
    const c = await this.tx.cliente.findFirst({
      where: { salonId: this.salonId, telefone: phone, ativo: true },
    })
    if (!c) return null
    return {
      id: c.id,
      salonId: c.salonId,
      nome: c.nome,
      telefone: c.telefone ?? '',
      ativo: c.ativo ?? true,
    }
  }

  async activeCustomerByE164(phone:string):Promise<(BookingParty & {telefone:string})|null>{
    const rows=(await this.tx.cliente.findMany({where:{salonId:this.salonId,ativo:true},select:{id:true,salonId:true,nome:true,telefone:true,ativo:true}})).filter(c=>brazilPhone(c.telefone)===phone)
    if(rows.length>1)throw new ConflictError('Telefone associado a mais de uma cliente','TELEFONE_AMBIGUO')
    const c=rows[0];return c?{id:c.id,salonId:c.salonId,nome:c.nome,telefone:c.telefone,ativo:c.ativo}:null
  }

  async botAuthorized(keyHash:string,telefone:string,now:Date){
    const [integracao,conversa]=await Promise.all([this.tx.integracaoSalao.findFirst({where:{salonId:this.salonId,tipo:'WHATSAPP',status:'ATIVA',chaveRoboHash:keyHash},select:{id:true}}),this.tx.conversaRobo.findUnique({where:{salonId_telefone:{salonId:this.salonId,telefone}},select:{pausadaAte:true}})])
    return !!integracao&&(!conversa?.pausadaAte||conversa.pausadaAte<=now)
  }

  async createCustomer(nome: string, telefone: string): Promise<BookingParty & { telefone: string }> {
    const c = await this.tx.cliente.create({
      data: { salonId: this.salonId, nome, telefone },
    })
    return {
      id: c.id,
      salonId: c.salonId,
      nome: c.nome,
      telefone: c.telefone ?? '',
      ativo: c.ativo ?? true,
    }
  }

  async blockCustomer(): Promise<BookingParty | null> {
    const c = await this.tx.cliente.findFirst({
      where: { salonId: this.salonId, nome: 'Bloqueio de Horario' },
    })
    if (!c) return null
    return {
      id: c.id,
      salonId: c.salonId,
      nome: c.nome,
      ativo: c.ativo ?? true,
    }
  }

  async firstActiveService(): Promise<BookingService | null> {
    const s = await this.tx.servico.findFirst({
      where: { salonId: this.salonId, ativo: true },
    })
    if (!s) return null
    return {
      id: s.id,
      salonId: s.salonId,
      nome: s.nome,
      ativo: s.ativo ?? true,
      precoBase: s.precoBase,
      duracaoMinutos: s.duracaoMinutos,
      upsells: [],
    }
  }

  async occupied(
    profissionalId: string,
    start: Date,
    endExclusive: Date,
    ignoreId?: string,
  ): Promise<OccupiedBooking[]> {
    const rows = await this.tx.agendamento.findMany({
      where: {
        salonId: this.salonId,
        profissionalId,
        dataHora: { gte: start, lt: endExclusive },
        status: { in: OCCUPIED_APPOINTMENT_STATUSES },
        ...(ignoreId ? { id: { not: ignoreId } } : {}),
      },
      include: {
        servico: true,
        adicionais: { include: { adicional: true } },
      },
    })
    return rows.map(r => ({
      id: r.id,
      profissionalId: r.profissionalId,
      dataHora: r.dataHora,
      duracaoMinutos: r.duracaoMinutos ?? null,
      servico: { duracaoMinutos: r.servico?.duracaoMinutos ?? 30 },
      adicionais: (r.adicionais ?? []).map(a => ({
        adicional: { duracaoMinutos: a.adicional?.duracaoMinutos ?? 0 },
      })),
    }))
  }

  async createBooking(
    row: CreateBookingRow,
  ): Promise<{ id: string; status: string; observacoes: string | null }> {
    const created = await this.tx.agendamento.create({
      data: {
        salonId: this.salonId,
        clienteId: row.clienteId,
        profissionalId: row.profissionalId,
        servicoId: row.servicoId,
        dataHora: row.dataHora,
        status: row.status,
        publicActorId: row.publicActorId,
        ...(row.origem ? { origem: row.origem } : {}),
        ...(row.criadoPorUsuarioId ? { criadoPorUsuarioId: row.criadoPorUsuarioId } : {}),
        ...(row.duracaoMinutos !== undefined ? { duracaoMinutos: row.duracaoMinutos } : {}),
        ...(row.observacoes !== undefined ? { observacoes: row.observacoes } : {}),
      },
    })
    return {
      id: created.id,
      status: created.status,
      observacoes: created.observacoes ?? null,
    }
  }

  async linkExtra(
    agendamentoId: string,
    adicionalId: string,
    profissionalId: string,
  ): Promise<void> {
    await this.tx.agendamentoAdicional.create({
      data: { agendamentoId, adicionalId, profissionalId },
    })
  }

  async changeBooking(
    id: string,
    change: { confirmadoEm?:Date; confirmadoPor?:'cliente'|'salao'; dataHora?: Date; status?: string; observacoes?: string; motivoCancelamento?: string; chegadaEm?: Date; iniciadoEm?: Date; profissionalId?: string; noShowMarcadoPor?: string; noShowDesfeitoEm?: Date },
  ): Promise<void> {
    await this.tx.agendamento.update({
      where: { id, salonId: this.salonId },
      data: {
        ...(change.confirmadoEm ? {confirmadoEm:change.confirmadoEm,confirmadoPor:change.confirmadoPor} : {}),
        ...(change.profissionalId !== undefined ? { profissionalId: change.profissionalId } : {}),
        ...(change.noShowMarcadoPor !== undefined ? { noShowMarcadoPor: change.noShowMarcadoPor } : {}),
        ...(change.noShowDesfeitoEm !== undefined ? { noShowDesfeitoEm: change.noShowDesfeitoEm } : {}),
        ...(change.dataHora !== undefined ? { dataHora: change.dataHora } : {}),
        ...(change.chegadaEm !== undefined ? { chegadaEm: change.chegadaEm } : {}),
        ...(change.iniciadoEm !== undefined ? { iniciadoEm: change.iniciadoEm } : {}),
        ...(change.motivoCancelamento !== undefined ? {motivoCancelamento:change.motivoCancelamento} : {}),
        ...(change.status !== undefined ? { status: change.status } : {}),
        ...(change.observacoes !== undefined ? { observacoes: change.observacoes } : {}),
      },
    })
  }

  async lastNoShowStatus(id: string): Promise<string | null> {
    const event = await this.tx.domainEventOutbox.findFirst({ where:{salonId:this.salonId,aggregateId:id,eventType:'agendamento.nao-compareceu'}, orderBy:[{createdAt:'desc'},{eventId:'desc'}], select:{payload:true} })
    const payload = event?.payload
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null
    return typeof payload.statusAnterior === 'string' && payload.acao === 'marcado' ? payload.statusAnterior : null
  }

  async reservasEspera(data:string,now:Date){
    return this.tx.listaEspera.findMany({where:{salonId:this.salonId,data,status:'avisada',reservadoAte:{gt:now}}})
  }
  async garantirEspera(clienteId:string,servicoId:string,profissionalId:string,dataHora:Date,now:Date,ofertaToken?:string){
    if(!ofertaToken) return
    const rows=await this.reservasEspera(dataHora.toISOString().slice(0,10),now)
    const o=validarOfertaEspera(rows,{profissionalId,servicoId,inicio:dataHora.toISOString().slice(0,16),duracaoMin:1,ofertaToken},now)
    if(!o||o.clienteId!==clienteId) throw new ConflictError('Oferta pertence a outra cliente','OFERTA_ESPERA_INVALIDA')
    const result=await this.tx.listaEspera.updateMany({where:{id:o.id,salonId:this.salonId,status:'avisada',reservadoAte:{gt:now},ofertaToken},data:{status:'garantiu'}})
    if(result.count!==1) throw new ConflictError('Oferta já utilizada','OFERTA_ESPERA_INVALIDA')
  }

  async findCreateReplayBinding(operationId: string): Promise<ReplayCreateBinding> {
    const previous = await this.tx.idempotentOperation.findUnique({
      where: {
        salonId_operationScope_operationId: {
          salonId: this.salonId,
          operationScope: 'agenda:create',
          operationId,
        },
      },
    })
    if (!previous) {
      return {
        receiptExists: false,
        storedActorId: null,
        bookingId: null,
        currentPublicActorId: null,
      }
    }
    const rawId = (previous.result as { id?: unknown } | null)?.id
    const bookingId = typeof rawId === 'string' && rawId.trim().length > 0 ? rawId : null
    if (!bookingId) {
      return {
        receiptExists: true,
        storedActorId: previous.actorId,
        bookingId: null,
        currentPublicActorId: null,
      }
    }
    const booking = await this.tx.agendamento.findFirst({
      where: { id: bookingId, salonId: this.salonId },
    })
    return {
      receiptExists: true,
      storedActorId: previous.actorId,
      bookingId,
      currentPublicActorId: booking?.publicActorId ?? null,
    }
  }
}

export class PrismaAgendaCommandsFactory implements IAgendaCommandsFactory {
  constructor(private readonly client: PrismaClient = db) {}

  forActor(actor: AgendaActor): IDurableOperation<AgendaTx> {
    return new PrismaOperationRunner(this.client, tx => new PrismaAgendaTx(tx, actor))
  }
}
