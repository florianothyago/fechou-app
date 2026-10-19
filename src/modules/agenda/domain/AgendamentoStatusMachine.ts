export const AGENDAMENTO_STATUS = {
  AGENDADO: 'agendado',
  CONFIRMADO: 'confirmado',
  EM_ANDAMENTO: 'em_andamento',
  FINALIZADO: 'finalizado',
  CANCELADO: 'cancelado',
  NAO_COMPARECEU: 'nao_compareceu',
} as const

export type AgendamentoStatus = typeof AGENDAMENTO_STATUS[keyof typeof AGENDAMENTO_STATUS]

const STATUS_ALIASES: Readonly<Record<string, AgendamentoStatus>> = {
  no_show: AGENDAMENTO_STATUS.NAO_COMPARECEU,
  'nao-compareceu': AGENDAMENTO_STATUS.NAO_COMPARECEU,
  nao_compareceu: AGENDAMENTO_STATUS.NAO_COMPARECEU,
}

export const STATUS_NAO_COMPARECEU_COMPATIVEIS = Object.freeze(Object.keys(STATUS_ALIASES))

export function normalizarAgendamentoStatus(status: string): string {
  return STATUS_ALIASES[status] ?? status
}

export const STATUS_FINALIZADOS = [AGENDAMENTO_STATUS.FINALIZADO] as const

import { ValidationError } from '@/shared/errors/domain-errors'
export function assertMutable(status:string) {
  if (!['agendado','confirmado','em_andamento','em_atendimento'].includes(status)) throw new ValidationError(`So e possivel alterar agendamentos ativos. Atual: ${status}`)
}
