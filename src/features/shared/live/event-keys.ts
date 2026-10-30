import { qk } from '../query/query-keys'

/** Tipos do contrato `EventoAoVivo` (API-CONTRACTS § Canal ao vivo, BE-LIVE). */
export const EVENTO_TIPOS = [
  'agendamento.criado',
  'agendamento.alterado',
  'agendamento.confirmado',
  'agendamento.nao-compareceu',
  'atendimento.chegada',
  'atendimento.iniciado',
  'atendimento.concluido',
  'caixa.fechado',
  'despesa.lancada',
  'repasse.registrado',
  'mensagem.status',
  'lista-espera.vaga',
  'notificacao.nova',
] as const

export type EventoTipo = (typeof EVENTO_TIPOS)[number]

/** O canal só avisa que algo mudou: sem nome, telefone, valor nem dado de saúde (DEC-030). */
export interface EventoAoVivo {
  id: string
  tipo: EventoTipo
  recurso: string
  recursoId: string
  ocorridoEm: string
}

export type ChavePrefixo = readonly [salaoId: string, ...resto: readonly string[]]

/**
 * Mapa único evento → chaves a invalidar (cartão dados-ao-vivo, "Mapa evento → telas").
 * Só prefixos da fábrica `qk`; o salão entra como primeiro item da chave.
 *
 * Tipos que o contrato tem e o cartão não lista (`agendamento.nao-compareceu`, `atendimento.iniciado`,
 * `notificacao.nova`) seguem a família mais próxima; ajuste aqui se o produto disser outra coisa.
 */
export const EVENTO_PARA_CHAVES: Readonly<Record<EventoTipo, (salaoId: string) => readonly ChavePrefixo[]>> = {
  'agendamento.criado': (s) => [qk.inicio.todas(s), qk.agenda.todas(s), qk.clientes.todas(s)],
  'agendamento.alterado': (s) => [qk.inicio.todas(s), qk.agenda.todas(s), qk.clientes.todas(s)],
  'agendamento.confirmado': (s) => [qk.inicio.todas(s), qk.agenda.todas(s)],
  'agendamento.nao-compareceu': (s) => [qk.inicio.todas(s), qk.agenda.todas(s), qk.clientes.todas(s)],
  'atendimento.chegada': (s) => [qk.inicio.todas(s), qk.agenda.todas(s)],
  'atendimento.iniciado': (s) => [qk.inicio.todas(s), qk.agenda.todas(s)],
  'atendimento.concluido': (s) => [
    qk.inicio.todas(s),
    qk.agenda.todas(s),
    qk.financeiro.dia.prefixo(s),
    qk.financeiro.painel.prefixo(s),
    qk.financeiro.mes.prefixo(s),
    qk.ganhos.todas(s),
  ],
  'caixa.fechado': (s) => [qk.financeiro.dia.prefixo(s), qk.financeiro.despesas.prefixo(s), qk.financeiro.painel.prefixo(s)],
  'despesa.lancada': (s) => [
    qk.financeiro.dia.prefixo(s),
    qk.financeiro.despesas.prefixo(s),
    qk.financeiro.painel.prefixo(s),
    qk.financeiro.mes.prefixo(s),
  ],
  'repasse.registrado': (s) => [qk.financeiro.repasses.prefixo(s), qk.financeiro.mes.prefixo(s), qk.ganhos.todas(s)],
  'mensagem.status': (s) => [qk.mensagens.todas(s), qk.clientes.ficha.prefixo(s)],
  'lista-espera.vaga': (s) => [qk.agenda.todas(s), qk.notificacoes.todas(s)],
  'notificacao.nova': (s) => [qk.notificacoes.todas(s)],
}

export function ehEventoTipo(valor: unknown): valor is EventoTipo {
  return typeof valor === 'string' && (EVENTO_TIPOS as readonly string[]).includes(valor)
}

export function chavesDoEvento(tipo: EventoTipo, salaoId: string): readonly ChavePrefixo[] {
  return EVENTO_PARA_CHAVES[tipo](salaoId)
}

/** Valida o corpo `data:` do SSE; devolve `null` para JSON ruim ou tipo desconhecido (ignorado, nunca erro). */
export function lerEventoAoVivo(dados: unknown): EventoAoVivo | null {
  let corpo: unknown = dados
  if (typeof dados === 'string') {
    try {
      corpo = JSON.parse(dados)
    } catch {
      return null
    }
  }
  if (typeof corpo !== 'object' || corpo === null) return null
  const { id, tipo, recurso, recursoId, ocorridoEm } = corpo as Record<string, unknown>
  if (!ehEventoTipo(tipo)) return null
  if (typeof id !== 'string' || typeof recurso !== 'string' || typeof recursoId !== 'string' || typeof ocorridoEm !== 'string') {
    return null
  }
  return { id, tipo, recurso, recursoId, ocorridoEm }
}
