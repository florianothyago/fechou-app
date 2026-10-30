import type {
  Adicional,
  Profissional,
  ResultadoComissaoItem,
  ServicoPrincipal,
} from '../../domain/comissao/types'
import type { FinancialContext } from './IFinanceiroRepository'
import type { IDurableOperation } from '@/shared/application/ports/IDurableOperation'
import type { IUnitOfWork } from '@/shared/application/ports/IUnitOfWork'
import type { ActiveIdentitySnapshot } from '@/modules/identidade'

export type Scoped<T> = T & { salonId: string }

export interface ClosingSnapshot {
  id: string
  salonId: string
  status: string
  profissional: Scoped<Profissional & { ativo: boolean }>
  cliente: { id: string; salonId: string; nome: string }
  servico: Scoped<ServicoPrincipal>
  adicionais: {
    adicional: Scoped<Adicional>
    profissionalId: string
    fornecedorId: string | null
  }[]
}

export interface BalanceSnapshot {
  profissionalId: string
  nome: string
  saldoAPagar: number
}

export interface LedgerSnapshot {
  id: string
  salonId: string
  agendamentoId: string | null
  profissionalId: string | null
  tipoMovimento: string
  descricao: string
  valor: number
  estornoDeId: string | null
}

export interface PaymentWrite {
  agendamentoId: string
  formaPagamento: string
  valorTotal: number
  valorServicos: number
  valorGorjeta: number
  dataPagamento: Date
}

export interface LedgerWrite {
 formaSaida?:string
  agendamentoId: string | null
  profissionalId: string | null
  tipoMovimento: string
  descricao: string
  valor: number
  estornoDeId?: string
}

export interface FinanceiroTx {
  salonTimeZone(): Promise<string>
  nextPayout?(profissionalId: string, now: Date): Promise<{quando:string;regra:string}|null>
  activeIdentity(userId: string): Promise<ActiveIdentitySnapshot | null>
  loadClosing(agendamentoId: string): Promise<ClosingSnapshot | null>
  loadAdditionalItems?(servicoId: string, ids: string[], profissionalId: string): Promise<ClosingSnapshot['adicionais']>
  saveAdditionalItems?(agendamentoId: string, items: ClosingSnapshot['adicionais']): Promise<void>
  activeProfessionalIds(ids: readonly string[]): Promise<readonly string[]>
  loadBalance(profissionalId: string): Promise<BalanceSnapshot | null>
  loadLedger(id: string): Promise<LedgerSnapshot | null>
  findReversal(originalId: string): Promise<{ id: string } | null>
  markFinalized(id: string, expectedStatus: string): Promise<boolean>
  writePayment(value: PaymentWrite): Promise<void>
  writeTechnicalNote(value: { clienteId: string; agendamentoId: string; profissionalId: string; texto: string }): Promise<void>
  closingProfessionalAmount(agendamentoId: string, profissionalId: string): Promise<number | undefined>
  writeCommissions(agendamentoId: string, values: readonly ResultadoComissaoItem[]): Promise<void>
  creditBalance(profissionalId: string, amount: number): Promise<void>
  changeBalance(profissionalId: string, delta: number, minimumBefore: number | null): Promise<boolean>
  appendLedger(value: LedgerWrite): Promise<{ id: string; valor: number }>
  listLedgerForClosing(start: Date, endExclusive: Date): Promise<readonly { valor: number }[]>
  createCashClosing(date: Date, totalCentavos: number): Promise<{ id: string }>
}

export interface IFinanceiroCommandsFactory {
  forActor(ctx: FinancialContext): IDurableOperation<FinanceiroTx> & IUnitOfWork<FinanceiroTx>
}
