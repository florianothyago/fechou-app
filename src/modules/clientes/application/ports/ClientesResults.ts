import type { retention } from '../../domain/RetentionPolicy';
export interface CustomerSummary { id: string; nome: string; telefone: string }
export interface SaveResult extends CustomerSummary { optOutComunicacao: boolean }
export type ListResult = SaveResult[]
export type RetentionCustomer = CustomerSummary & ReturnType<typeof retention>
export interface QueueResult { clientes: RetentionCustomer[]; bloqueados: RetentionCustomer[] }
export interface HistoryResult {
 cliente: CustomerSummary
 estatisticas: { totalAtendimentos: number; totalGasto: number; cancelados: number; naoCompareceu: number; ultimaVisita: string | null }
 agendamentos: { id: string; data: string; horario: string; profissional: string; servico: string; adicionais: string[]; status: string; valor: number; formaPagamento: string }[]
}
