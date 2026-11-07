import { z } from 'zod'

/**
 * Contrato `GET /api/agenda/hoje` (API-CONTRACTS § Agenda e balcão e § Ampliação de `/hoje`) e das duas
 * escritas do balcão (`POST /api/agenda/[id]/chegada` e `/iniciar`).
 *
 * Datas civis (`YYYY-MM-DD`, `YYYY-MM-DDTHH:mm`) chegam já no fuso do salão e NÃO são reconvertidas
 * (cartão date-fns-tz, regra 6); só os instantes (`agora`, `chegadaEm`, `iniciadoEm`) são ISO com fuso.
 * Campo que o servidor mandar a mais é ignorado; campo que faltar é erro de leitura (nunca "zero").
 */

const dataCivil = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const dataHoraCivil = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/)
const instante = z.iso.datetime({ offset: true })
const minutos = z.number().int().nonnegative()
const ref = z.object({ id: z.string().min(1), nome: z.string() })
/**
 * Cliente do dia com os indicadores da ampliação de `/hoje`. `cuidado` (texto do cuidado ativo) só vem para gestora e
 * recepcionista (FID-02); a profissional recebe só `temCuidado`. `telefone` chega junto com a cliente e alimenta o
 * WhatsApp de 1 clique da confirmação; sem ele o botão não aparece.
 */
const clienteDoDia = ref.extend({
  faltasRecentes: minutos,
  primeiraVisita: z.boolean(),
  temCuidado: z.boolean(),
  cuidado: z.string().nullable().optional(),
  telefone: z.string().nullable().optional(),
})

const naEspera = z.object({
  agendamentoId: z.string().min(1),
  observacoes: z.string().nullable().optional(),
  cliente: clienteDoDia,
  profissional: ref,
  servico: ref,
  horario: dataHoraCivil,
  chegadaEm: instante,
  esperaMin: minutos,
})

const emAtendimento = z.object({
  agendamentoId: z.string().min(1),
  observacoes: z.string().nullable().optional(),
  cliente: clienteDoDia,
  profissional: ref,
  servico: ref,
  iniciadoEm: instante,
  previstoFim: dataHoraCivil,
})

const proxima = z.object({
  agendamentoId: z.string().min(1),
  observacoes: z.string().nullable().optional(),
  cliente: clienteDoDia,
  profissional: ref,
  servico: ref,
  horario: dataHoraCivil,
  duracaoMin: minutos,
  status: z.string().min(1),
  /** Lido de `Agendamento.confirmadoEm` (FID-02): "Confirmou" ou "Não confirmou". */
  confirmacao: z.enum(['pendente', 'confirmada']),
})

const lacuna = z.object({
  profissional: ref,
  inicio: dataHoraCivil,
  fim: dataHoraCivil,
  minutos,
})

const membroEquipe = z.object({
  profissional: ref,
  status: z.enum(['livre', 'atendendo', 'folga']),
  proximoHorario: dataHoraCivil.nullable(),
  atendimentosHoje: minutos,
})

export const hojeSchema = z.object({
  data: dataCivil,
  timeZone: z.string().min(1).nullable(),
  agora: instante,
  ocupacaoPct: z.number().min(0).max(100),
  /**
   * Só a gestora recebe (BR-AUT-007); valores em reais, calculados no servidor. Ausente = não mostrar dinheiro.
   * `previstoDia` = tudo o que o dia vale (fechados + abertos); `previsto` = o que ainda falta fechar.
   */
  dinheiro: z
    .object({ recebido: z.number().nonnegative(), previsto: z.number().nonnegative(), previstoDia: z.number().nonnegative() })
    .optional(),
  /** Resumo do dia inteiro (FID-02). `comCuidado` só para gestora e recepcionista. */
  resumoHoje: z.object({
    semConfirmar: minutos,
    primeiraVisita: minutos,
    comCuidado: z.array(z.object({ clienteNome: z.string(), texto: z.string() })).optional(),
  }),
  equipe: z.array(membroEquipe),
  resumo: z.object({ total: minutos, concluidos: minutos, cancelados: minutos, naoCompareceu: minutos }),
  naEspera: z.array(naEspera),
  emAtendimento: z.array(emAtendimento),
  proximas: z.array(proxima),
  lacunas: z.array(lacuna),
  amanha: z.object({
    total: minutos,
    ocupacaoPct: z.number().min(0).max(100),
    semConfirmar: minutos,
    primeiraVisita: minutos,
    primeiro: dataHoraCivil.nullable(),
    porProfissional: z.array(z.object({ profissional: ref, total: minutos })),
  }),
})

export type Hoje = z.infer<typeof hojeSchema>
export type HojeNaEspera = Hoje['naEspera'][number]
export type HojeEmAtendimento = Hoje['emAtendimento'][number]
export type HojeProxima = Hoje['proximas'][number]
export type HojeLacuna = Hoje['lacunas'][number]
export type HojeMembroEquipe = Hoje['equipe'][number]

export function decodificarHoje(entrada: unknown): Hoje {
  return hojeSchema.parse(entrada)
}

const recibo = z.object({
  id: z.string().min(1),
  status: z.string().min(1),
  chegadaEm: instante.nullable(),
  iniciadoEm: instante.nullable(),
})

export type ReciboBalcao = z.infer<typeof recibo>

/** `POST /api/agenda/[id]/chegada` e `/iniciar` respondem `{ id, status, chegadaEm, iniciadoEm }`. */
export function decodificarReciboBalcao(entrada: unknown): ReciboBalcao {
  return recibo.parse(entrada)
}

/** `PUT /api/agenda/no-show` e `PUT /api/agenda/cancelar`: só confirmamos que veio um objeto (o recibo é do servidor). */
export function decodificarReciboAgenda(entrada: unknown): Record<string, unknown> {
  return z.record(z.string(), z.unknown()).parse(entrada)
}
