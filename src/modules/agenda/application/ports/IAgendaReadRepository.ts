export interface AgendaSalon { id: string; nome: string; slug: string; horaAbertura: number; horaFechamento: number }
export interface AgendaProfessional { id: string; nome: string; tipoVinculo: string }
export interface AgendaExtra { id: string; nome: string; preco: number; duracaoMinutos: number }
export interface AgendaService { id: string; nome: string; precoBase: number; duracaoMinutos: number }
export interface AgendaAppointment {
 id: string; profissionalId: string; servicoId: string; dataHora: Date; status: string; observacoes: string | null; duracaoMinutos: number | null
 cliente: { nome: string; telefone: string }; profissional: { nome: string }; servico: AgendaService
 adicionais: { adicional: AgendaExtra }[]
}
export interface AgendaPeriod { salonId: string; start: Date; end: Date; profissionalId?: string; occupiedOnly?: boolean }
export interface IAgendaReadRepository {
 salonBySlug(slug: string): Promise<AgendaSalon | null>
 salonById(salonId: string): Promise<AgendaSalon | null>
 professional(salonId: string, id: string): Promise<AgendaProfessional | null>
 professionals(salonId: string): Promise<AgendaProfessional[]>
 services(salonId: string): Promise<(AgendaService & { upsells: { adicional: AgendaExtra }[] })[]>
 appointments(period: AgendaPeriod): Promise<AgendaAppointment[]>
 dates(period: AgendaPeriod): Promise<{ dataHora: Date }[]>
}
export interface AgendaQuery { data?: string; mes?: string; inicio?: string; fim?: string; slug?: string; profissional?: string; profissionalId?: string; duracaoServico?: string }
