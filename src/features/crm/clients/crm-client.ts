import { z } from 'zod'
import { HttpError, requestJson } from '@/features/shared/http/request-json'

const customerSchema = z.object({
  id: z.string().min(1),
  nome: z.string().min(1),
  telefone: z.string().default(''),
  optOutComunicacao: z.boolean().default(false),
})

const retentionCustomerSchema = z.object({
  id: z.string().min(1),
  nome: z.string().min(1),
  telefone: z.string().default(''),
  cicloEsperadoDias: z.number().int().positive(),
  origemCiclo: z.enum(['MEDIA_HISTORICA', 'DEFAULT_SALAO']).or(z.string()),
  diasSemVir: z.number().int().nonnegative().nullable(),
  atrasadaParaRetorno: z.boolean(),
  elegivelParaDisparoReativacao: z.boolean(),
  elegivel: z.boolean(),
  motivoBloqueio: z.string().optional(),
  atrasoRelativo: z.number().finite().optional(),
})

const retentionQueueSchema = z.object({
  clientes: z.array(retentionCustomerSchema),
  bloqueados: z.array(retentionCustomerSchema).default([]),
})

export type CrmCustomerDTO = z.infer<typeof customerSchema>
export type CrmRetentionCustomerDTO = z.infer<typeof retentionCustomerSchema>
export type CrmRetentionQueueDTO = z.infer<typeof retentionQueueSchema>

export interface SaveCustomerInput {
  id?: string
  nome: string
  telefone?: string
  optOutComunicacao?: boolean
}

export function describeCustomerMutationError(error: unknown): string {
  if (error instanceof HttpError) {
    if (error.kind === 'unauthenticated') {
      return 'Sua sessão expirou. Entre novamente para salvar o cadastro.'
    }
    if (error.kind === 'forbidden') {
      return 'Você não tem permissão para alterar o cadastro de clientes.'
    }
    if (error.kind === 'validation') {
      return 'Confira o nome e o telefone informados antes de salvar.'
    }
    if (error.kind === 'network') {
      return 'Sem conexão com o servidor. Seus dados continuam no formulário para tentar novamente.'
    }
    if (error.kind === 'server') {
      return 'O servidor encontrou uma falha ao salvar o cliente. Seus dados foram preservados.'
    }
    return error.message
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }
  return 'Não foi possível salvar o cliente.'
}

export function describeRetentionBlockReason(motivoBloqueio?: string): {
  label: string
  remediation: string
} {
  switch (motivoBloqueio) {
    case 'OPT_OUT':
      return {
        label: 'Opt-out ativo',
        remediation: 'A cliente optou por não receber comunicações promocionais.',
      }
    case 'SEM_TELEFONE':
      return {
        label: 'Sem telefone válido',
        remediation: 'Cadastre um número de WhatsApp válido no perfil da cliente.',
      }
    case 'SEM_VISITA_FINALIZADA':
      return {
        label: 'Sem visita concluída',
        remediation: 'A reativação requer ao menos um atendimento finalizado.',
      }
    case 'DENTRO_DO_CICLO':
      return {
        label: 'Dentro do ciclo de retorno',
        remediation: 'A cliente ainda está dentro do prazo esperado de retorno.',
      }
    case 'AGENDAMENTO_FUTURO_ATIVO':
      return {
        label: 'Agendamento futuro ativo',
        remediation: 'A cliente já possui horário agendado.',
      }
    case 'COOLDOWN_RECENTE':
      return {
        label: 'Contato recente (cooldown)',
        remediation: 'Aguarde o intervalo mínimo entre mensagens promocionais.',
      }
    case 'INATIVA':
      return {
        label: 'Cadastro inativo',
        remediation: 'Cliente marcada como inativa.',
      }
    default:
      return {
        label: motivoBloqueio || 'Bloqueado por regra',
        remediation: 'Verifique os critérios de elegibilidade da cliente.',
      }
  }
}

export function loadCrmCustomers(signal?: AbortSignal): Promise<CrmCustomerDTO[]> {
  return requestJson(
    '/api/clientes',
    value => z.array(customerSchema).parse(value),
    { signal },
  )
}

export function saveCrmCustomer(
  input: SaveCustomerInput,
  signal?: AbortSignal,
): Promise<CrmCustomerDTO> {
  return requestJson(
    '/api/clientes',
    value => customerSchema.parse(value),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: input.id,
        nome: input.nome.trim(),
        telefone: input.telefone?.trim() ?? '',
        optOutComunicacao: input.optOutComunicacao,
      }),
      signal,
    },
  )
}

export function loadCrmRetentionQueue(signal?: AbortSignal): Promise<CrmRetentionQueueDTO> {
  return requestJson(
    '/api/clientes/reativacao',
    value => retentionQueueSchema.parse(value),
    { signal },
  )
}
