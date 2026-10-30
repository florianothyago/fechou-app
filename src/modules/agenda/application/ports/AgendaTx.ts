import type { ActiveIdentitySnapshot } from '@/modules/identidade'
import type { IDurableOperation } from '@/shared/application/ports/IDurableOperation'
import type { AgendaActor } from './IAgendaRepository'

export interface BookingParty {
  id: string
  salonId: string
  nome: string
  ativo: boolean
}

export interface BookingExtra {
  id: string
  salonId: string
  nome: string
  ativo: boolean
  preco: number
  duracaoMinutos: number
}

export interface BookingService {
  id: string
  salonId: string
  nome: string
  ativo: boolean
  precoBase: number
  duracaoMinutos: number
  upsells: { adicional: BookingExtra }[]
}

export interface OccupiedBooking {
  id: string
  profissionalId: string
  dataHora: Date
  duracaoMinutos: number | null
  servico: { duracaoMinutos: number }
  adicionais: { adicional: { duracaoMinutos: number } }[]
}

export interface StoredBooking extends OccupiedBooking {
  salonId: string
  clienteId: string
  servicoId: string
  status: string
  observacoes: string | null
  publicActorId: string | null
  confirmadoEm?:Date|null
  chegadaEm?: Date | null
  iniciadoEm?: Date | null
  cliente: BookingParty & { telefone: string }
  profissional: BookingParty
  servico: BookingService
  adicionais: { adicionalId: string; adicional: BookingExtra }[]
}

export interface CreateBookingRow {
  clienteId: string
  profissionalId: string
  servicoId: string
  dataHora: Date
  status: string
  publicActorId: string | null
  duracaoMinutos?: number
  observacoes?: string
  origem?: string
  criadoPorUsuarioId?: string
}

export interface ReplayCreateBinding {
  receiptExists: boolean
  storedActorId: string | null
  bookingId: string | null
  currentPublicActorId: string | null
}

export interface AgendaTx {
  botAuthorized?(keyHash:string,telefone:string,now:Date):Promise<boolean>
  slotRules?(profissionalId:string,data:string):Promise<import('../queries/regras-publicas-v3').RegrasReservaV3>
  publicPolicy?():Promise<{timeZone:string|null;limiteCancelamentoLinkMin:number;contatoSalao:string}>
  activeIdentity(userId: string): Promise<ActiveIdentitySnapshot | null>
  salonExists(): Promise<boolean>
  loadOpeningHours(): Promise<{ horaAbertura: number; horaFechamento: number }>
  loadBooking(id: string): Promise<StoredBooking | null>
  professionalCanDoService?(profissionalId: string, servicoId: string): Promise<boolean>
  activeProfessional(id: string): Promise<BookingParty | null>
  activeService(id: string): Promise<BookingService | null>
  linkedActiveExtra(servicoId: string, adicionalId: string): Promise<BookingExtra | null>
  activeCustomer(id: string): Promise<(BookingParty & { telefone: string }) | null>
  activeCustomerByPhone(phone: string): Promise<(BookingParty & { telefone: string }) | null>
  activeCustomerByE164?(phone:string):Promise<(BookingParty & { telefone:string })|null>
  createCustomer(nome: string, telefone: string): Promise<BookingParty & { telefone: string }>
  saveShortLink?(agendamentoId:string,actorId:string,codigoHash:string,expiraEm:Date):Promise<void>
  blockCustomer(): Promise<BookingParty | null>
  firstActiveService(): Promise<BookingService | null>
  occupied(
    profissionalId: string,
    start: Date,
    endExclusive: Date,
    ignoreId?: string,
  ): Promise<OccupiedBooking[]>
  createBooking(
    row: CreateBookingRow,
  ): Promise<{ id: string; status: string; observacoes: string | null }>
  linkExtra(agendamentoId: string, adicionalId: string, profissionalId: string): Promise<void>
  changeBooking(
    id: string,
    change: { confirmadoEm?:Date; confirmadoPor?:'cliente'|'salao'; dataHora?: Date; status?: string; observacoes?: string; motivoCancelamento?: string; chegadaEm?: Date; iniciadoEm?: Date; profissionalId?: string; noShowMarcadoPor?: string; noShowDesfeitoEm?: Date },
  ): Promise<void>
  lastNoShowStatus?(id: string): Promise<string | null>
  reservasEspera?(data:string,now:Date):Promise<import('../queries/oferta-espera').OfertaEspera[]>
  garantirEspera?(clienteId:string,servicoId:string,profissionalId:string,dataHora:Date,now:Date,ofertaToken?:string):Promise<void>
  findCreateReplayBinding(operationId: string): Promise<ReplayCreateBinding>
}

export interface IBookingAccessTokens {
  create(actorId: string, salonId: string, bookingId: string): Promise<string>
  createCustomerGrant?(salonId:string,clienteId:string):Promise<string>
}

export interface IAgendaCommandsFactory {
  forActor(actor: AgendaActor): IDurableOperation<AgendaTx>
}
