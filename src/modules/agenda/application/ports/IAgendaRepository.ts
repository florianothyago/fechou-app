import type { IDurableOperation } from '@/shared/application/ports/IDurableOperation'
import type { AgendaTx } from './AgendaTx'

export type AgendaActor = { salonId: string; actorId: string; role: 'gestor' | 'profissional' | 'recepcionista' | 'public' | 'bot'; profissionalId?: string | null; bookingId?: string; telefoneConversa?:string; botKeyHash?:string }
export interface AgendaCreateInput { /** Cliente comprovada pelo link pessoal (BR-CLI-010); só a rota pública preenche, depois de validar o grant. */ clienteVerificadoId?: string; profissionalId: string; servicoId: string; dataHora: string; clienteId?: string; clienteNome?: string; clienteTelefone?: string; clienteNovo?: { nome: string; telefone: string }; upsellIds?: string[]; origem?: string; ofertaToken?:string }
export interface AgendaChangeInput { agendamentoId: string; profissionalId?: string; novaDataHora?: string; novaData?: string; novaHora?: string; observacoes?: string; adicionalId?: string; motivo?: string }
export interface AgendaBlockInput { profissionalId?: string; dataHora?: string; data?: string; horaInicio?: string; duracaoMinutos?: number; motivo?: string }
export interface AgendaBlockCommand extends AgendaBlockInput { profissionalId: string; duracaoMinutos: number }
export interface AgendaCreated { id: string; horario: string; cliente: string; profissional: string; servico: string; upsells: string[]; status: string; precoCentavos: number; preco: number; duracaoTotal: number; accessToken?: string; grantPerfil?:string; codigoCurto?:string }
export interface AgendaChanged { ok: boolean; status?: string; dataHoraIso?: string }
export interface AgendaBlocked { ok: boolean; bloqueio: { id: string; profissionalId: string; horario: string; data: string; motivo: string | null; status: string } }
export interface IAgendaRepository {
 forActor?(actor: AgendaActor): IDurableOperation<AgendaTx>
 create(actor: AgendaActor, input: AgendaCreateInput, operationId: string): Promise<AgendaCreated>
 change(actor: AgendaActor, action: 'reagendar' | 'cancelar' | 'no-show' | 'adicional', input: AgendaChangeInput, operationId: string): Promise<AgendaChanged>
 block(actor: AgendaActor, input: AgendaBlockCommand, operationId: string): Promise<AgendaBlocked>
 unblock(actor: AgendaActor, id: string, operationId: string): Promise<{ ok: boolean }>
}
