export interface AgendaSalon { id: string; nome: string; slug: string; horaAbertura: number; horaFechamento: number; timeZone?: string | null }
export interface AgendaProfessional { id: string; nome: string; tipoVinculo: string }
export interface AgendaExtra { id: string; nome: string; preco: number; duracaoMinutos: number }
export interface AgendaService { id: string; nome: string; precoBase: number; duracaoMinutos: number }
export interface AgendaAppointment {
 id: string; clienteId: string; profissionalId: string; servicoId: string; dataHora: Date; status: string; observacoes: string | null; duracaoMinutos: number | null
 cliente: { nome: string; telefone: string }; profissional: { nome: string }; servico: AgendaService
 adicionais: { adicional: AgendaExtra }[]
}
export interface AgendaPeriod { salonId: string; start: Date; end: Date; profissionalId?: string; occupiedOnly?: boolean }
export interface PublicBookingRecord {
 id: string
 salonId: string
 publicActorId: string | null
 status: string
 dataHora: Date
 duracaoMinutos: number | null
 profissional: { id: string; salonId: string; nome: string }
 servico: { id: string; salonId: string; nome: string; duracaoMinutos: number }
 adicionais: { adicional: { salonId: string; duracaoMinutos: number } }[]
}
export interface PublicBookingSummary {
 id: string
 status: string
 dataHoraCivil: string
 duracaoMinutos: number
 profissional: { id: string; nome: string }
 servico: { id: string; nome: string }
}
export interface IAgendaReadRepository {
 salonBySlug(slug: string): Promise<AgendaSalon | null>
 salonById(salonId: string): Promise<AgendaSalon | null>
 professional(salonId: string, id: string): Promise<AgendaProfessional | null>
 professionals(salonId: string): Promise<AgendaProfessional[]>
 services(salonId: string): Promise<(AgendaService & { upsells: { adicional: AgendaExtra }[] })[]>
 appointments(period: AgendaPeriod): Promise<AgendaAppointment[]>
 dates(period: AgendaPeriod): Promise<{ dataHora: Date }[]>
 publicBookingById(salonId: string, bookingId: string): Promise<PublicBookingRecord | null>
}
export interface AgendaQuery { data?: string; mes?: string; inicio?: string; fim?: string; slug?: string; profissional?: string; profissionalId?: string; duracaoServico?: string }
