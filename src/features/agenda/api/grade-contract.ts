import { z } from 'zod'

/**
 * `GET /api/agenda-grid?data=YYYY-MM-DD` (DTO atual de `src/modules/agenda/application/queries/grid.ts`).
 * A agenda da gestora no celular só lê o que mostra: o preço vem no DTO mas NÃO é decodificado, então
 * nenhum valor em dinheiro chega à tela (recepcionista nunca o vê; a gestora vê dinheiro nas telas financeiras).
 */

const hora = z.string().regex(/^\d{2}:\d{2}$/)

const agendamento = z.object({
  id: z.string().min(1),
  /** Minutos desde 00:00, no relógio da grade (convenção atual do servidor). */
  slotInicio: z.number().int().nonnegative(),
  slotFim: z.number().int().nonnegative(),
  cliente: z.string(),
  clienteId: z.string().min(1).optional(),
  clienteTelefone: z.string().optional().catch(''),
  telefone: z.string().optional().catch(''),
  servico: z.string(),
  adicionais: z.array(z.string()),
  status: z.string().min(1),
  observacoes: z.string().nullable().optional(),
  duracaoMinutos: z.number().int().nonnegative(),
  hora,
})

const profissional = z.object({
  profissionalId: z.string().min(1),
  nome: z.string(),
  tipoVinculo: z.string().optional(),
  agendamentos: z.array(agendamento),
})

export const gradeSchema = z.object({
  dataISO: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  horaAbertura: hora,
  horaFechamento: hora,
  profissionais: z.array(profissional),
})

export type Grade = z.infer<typeof gradeSchema>
export type GradeProfissional = Grade['profissionais'][number]
export type GradeAgendamento = GradeProfissional['agendamentos'][number]

export function decodificarGrade(entrada: unknown): Grade {
  return gradeSchema.parse(entrada)
}
