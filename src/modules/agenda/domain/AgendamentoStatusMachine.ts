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

import { z } from 'zod'
import { ValidationError } from '@/shared/errors/domain-errors'

export function assertMutable(status:string) {
  if (!['agendado','confirmado','em_andamento','em_atendimento'].includes(status)) throw new ValidationError(`So e possivel alterar agendamentos ativos. Atual: ${status}`)
}

export const agendaCreatedReceiptSchema = z.object({
  id: z.string(),
  horario: z.string(),
  cliente: z.string(),
  profissional: z.string(),
  servico: z.string(),
  upsells: z.array(z.string()),
  status: z.string(),
  precoCentavos: z.number(),
  duracaoTotal: z.number(),
  accessToken: z.string().optional(),
  grantPerfil: z.string().optional(),
  codigoCurto: z.string().optional(),
})

export const agendaChangedReceiptSchema = z.object({
  ok: z.boolean(),
  status: z.string().optional(),
  dataHoraIso: z.string().optional(),
})

export const agendaBlockedReceiptSchema = z.object({
  ok: z.boolean(),
  bloqueio: z.object({
    id: z.string(),
    profissionalId: z.string(),
    horario: z.string(),
    data: z.string(),
    motivo: z.string().nullable(),
    status: z.string(),
  }),
})

export const agendaCreatedReceiptCodec = {
  encode(result: {
    id: string
    horario: string
    cliente: string
    profissional: string
    servico: string
    upsells: string[]
    status: string
    precoCentavos: number
    preco: number
    duracaoTotal: number
    accessToken?: string
    grantPerfil?: string
    codigoCurto?: string
  }) {
    const { id, horario, cliente, profissional, servico, upsells, status, precoCentavos, duracaoTotal, accessToken, grantPerfil, codigoCurto } = result
    return agendaCreatedReceiptSchema.parse({
      id,
      horario,
      cliente,
      profissional,
      servico,
      upsells,
      status,
      precoCentavos,
      duracaoTotal,
      ...(accessToken !== undefined ? { accessToken } : {}),
      ...(grantPerfil !== undefined ? { grantPerfil } : {}),
      ...(codigoCurto !== undefined ? { codigoCurto } : {}),
    })
  },
  decode(stored: unknown) {
    const receipt = agendaCreatedReceiptSchema.parse(stored)
    return {
      ...receipt,
      preco: receipt.precoCentavos / 100,
    }
  },
}

export const agendaChangedReceiptCodec = {
  encode(result: z.infer<typeof agendaChangedReceiptSchema>) {
    return agendaChangedReceiptSchema.parse(result)
  },
  decode(stored: unknown) {
    return agendaChangedReceiptSchema.parse(stored)
  },
}

export const agendaBlockedReceiptCodec = {
  encode(result: z.infer<typeof agendaBlockedReceiptSchema>) {
    return agendaBlockedReceiptSchema.parse(result)
  },
  decode(stored: unknown) {
    return agendaBlockedReceiptSchema.parse(stored)
  },
}
