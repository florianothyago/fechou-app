import { z } from 'zod'

/**
 * Contratos que a Agenda do balcão (computador) e as telas da profissional leem e escrevem.
 * Fonte: API-CONTRACTS § "Agenda e balcão (BE-AGE-V3)" e § "Ampliação de GET /api/agenda/hoje".
 *
 * Regras de leitura:
 * - nenhum campo de dinheiro é decodificado aqui (o preço vem em algumas rotas antigas e é ignorado);
 * - campos da ampliação (`equipe`, `ocupacaoPct`, `telefone`, `primeiraVisita`, `temCuidado`, `confirmacao`) são
 *   opcionais: o backend da ampliação entra depois, e a ausência nunca derruba a tela nem vira "zero" inventado;
 * - datas civis (`YYYY-MM-DD`, `YYYY-MM-DDTHH:mm`) chegam no fuso do salão e não são reconvertidas.
 */

const dataCivil = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const dataHoraCivil = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/)
const instante = z.iso.datetime({ offset: true })
const minutos = z.number().int().nonnegative()
const ref = z.object({ id: z.string().min(1), nome: z.string() })

/** Cliente das listas do balcão, já com os campos da ampliação (todos opcionais). */
const clienteDoBalcao = ref.extend({
  faltasRecentes: minutos.optional().catch(undefined),
  telefone: z.string().optional().catch(undefined),
  primeiraVisita: z.boolean().optional().catch(undefined),
  temCuidado: z.boolean().optional().catch(undefined),
})

const naEspera = z.object({
  agendamentoId: z.string().min(1),
  observacoes: z.string().nullable().optional().catch(undefined),
  cliente: clienteDoBalcao,
  profissional: ref,
  servico: ref,
  horario: dataHoraCivil,
  chegadaEm: instante,
  esperaMin: minutos,
})

const emAtendimento = z.object({
  agendamentoId: z.string().min(1),
  observacoes: z.string().nullable().optional().catch(undefined),
  cliente: clienteDoBalcao,
  profissional: ref,
  servico: ref,
  iniciadoEm: instante,
  previstoFim: dataHoraCivil,
})

const proxima = z.object({
  agendamentoId: z.string().min(1),
  observacoes: z.string().nullable().optional().catch(undefined),
  cliente: clienteDoBalcao,
  profissional: ref,
  servico: ref,
  horario: dataHoraCivil,
  duracaoMin: minutos,
  status: z.string().min(1),
  /** `null` até o M6 (confirmação por mensagem); nunca inventado. */
  confirmacao: z.enum(['pendente', 'confirmada']).nullable().optional().catch(undefined),
})

const lacuna = z.object({
  profissional: ref,
  inicio: dataHoraCivil,
  fim: dataHoraCivil,
  minutos,
})

const membroDaEquipe = z.object({
  profissional: ref,
  status: z.enum(['livre', 'atendendo', 'folga']),
  proximoHorario: dataHoraCivil.nullable(),
  atendimentosHoje: minutos,
})

export const balcaoSchema = z.object({
  data: dataCivil,
  timeZone: z.string().min(1).nullable(),
  agora: instante,
  resumo: z.object({ total: minutos, concluidos: minutos, cancelados: minutos, naoCompareceu: minutos }),
  naEspera: z.array(naEspera),
  emAtendimento: z.array(emAtendimento),
  proximas: z.array(proxima),
  lacunas: z.array(lacuna),
  amanha: z.object({
    total: minutos,
    primeiro: dataHoraCivil.nullable(),
    porProfissional: z.array(z.object({ profissional: ref, total: minutos })),
  }),
  ocupacaoPct: z.number().min(0).max(100).optional().catch(undefined),
  equipe: z.array(membroDaEquipe).optional().catch(undefined),
})

export type Balcao = z.infer<typeof balcaoSchema>
export type BalcaoNaEspera = Balcao['naEspera'][number]
export type BalcaoEmAtendimento = Balcao['emAtendimento'][number]
export type BalcaoProxima = Balcao['proximas'][number]
export type BalcaoLacuna = Balcao['lacunas'][number]
export type BalcaoEquipe = NonNullable<Balcao['equipe']>[number]

export function decodificarBalcao(entrada: unknown): Balcao {
  return balcaoSchema.parse(entrada)
}

/** `GET /api/agenda/semana?inicio=`: ocupação por dia e profissional, sem valores. Só gestora e recepção. */
export const semanaSchema = z.object({
  inicio: dataCivil,
  fim: dataCivil,
  timeZone: z.string().min(1).nullable(),
  dias: z.array(
    z.object({
      data: dataCivil,
      fechado: z.boolean(),
      atendimentos: minutos,
      ocupacaoPct: z.number().min(0).max(100),
      porProfissional: z.array(
        z.object({ profissionalId: z.string().min(1), nome: z.string(), atendimentos: minutos, ocupacaoPct: z.number().min(0).max(100) }),
      ),
    }),
  ),
})

export type Semana = z.infer<typeof semanaSchema>

export function decodificarSemana(entrada: unknown): Semana {
  return semanaSchema.parse(entrada)
}

const upsell = z.object({ id: z.string().min(1), nome: z.string(), preco: z.number().finite().nonnegative(), duracaoMinutos: z.number().int().positive() })

/** `GET /api/agenda/publica?slug=`: serviços e profissionais do salão, aberto também à recepção. */
export const catalogoSchema = z.object({
  servicos: z.array(
    z.object({
      id: z.string().min(1),
      nome: z.string(),
      precoBase: z.number().finite().nonnegative(),
      duracaoMinutos: z.number().int().positive(),
      upsells: z.array(upsell).optional().catch(undefined),
    }),
  ),
})

export type Catalogo = z.infer<typeof catalogoSchema>
export type ServicoParaMarcar = Catalogo['servicos'][number]

export function decodificarCatalogo(entrada: unknown): Catalogo {
  return catalogoSchema.parse(entrada)
}

/** `GET /api/agenda/disponibilidade`: horários `HH:mm` livres do dia para a duração pedida. */
export const horariosSchema = z.object({ slots: z.array(z.string().regex(/^\d{2}:\d{2}$/)) })

export function decodificarHorarios(entrada: unknown): string[] {
  return horariosSchema.parse(entrada).slots
}

/** Cliente para marcar horário. `visitas` só vem da busca da profissional. */
export interface ClienteParaMarcar {
  id: string
  nome: string
  telefone: string
  visitas: number | null
}

const clienteDeLista = z.object({ id: z.string().min(1), nome: z.string(), telefone: z.string().catch('') })

const paginaDeClientes = z.object({ itens: z.array(clienteDeLista), nextCursor: z.string().nullable() })

/** Uma página de `GET /api/clientes` (gestora e recepção). Formato fora disso é erro, nunca lista vazia. */
export function decodificarPaginaDeClientes(entrada: unknown): { itens: ClienteParaMarcar[]; nextCursor: string | null } {
  const pagina = paginaDeClientes.parse(entrada)
  return {
    nextCursor: pagina.nextCursor,
    itens: pagina.itens.filter((c) => c.nome !== 'Bloqueio de Horario').map((c) => ({ ...c, visitas: null })),
  }
}

/** `GET /api/profissional/clientes?q=`: até 10, só nome, telefone e visitas. */
export function decodificarClientesDaProfissional(entrada: unknown): ClienteParaMarcar[] {
  return z
    .array(z.object({ id: z.string().min(1), nome: z.string(), telefone: z.string().catch(''), visitas: minutos }))
    .parse(entrada)
}

/** Recibos de escrita: só conferimos que veio um objeto; o servidor é a autoridade do resultado. */
export function decodificarRecibo(entrada: unknown): Record<string, unknown> {
  return z.record(z.string(), z.unknown()).parse(entrada)
}

/** `POST /api/agenda` responde `{ id, horario, cliente, ... }`. Guardamos só o id, o nome e a hora. */
export const reciboCriarSchema = z.object({ id: z.string().min(1), cliente: z.string().optional(), horario: z.string().optional() })

export function decodificarReciboCriar(entrada: unknown) {
  return reciboCriarSchema.parse(entrada)
}

/** Sessão completa de `GET /api/auth/me`: a moldura não guarda `profissionalId` nem `slug`. */
export interface SessaoDaAgenda {
  id: string
  salonId: string
  nome: string
  papel: 'gestor' | 'recepcionista' | 'profissional'
  profissionalId: string | null
  slug: string | null
}

export function decodificarSessaoDaAgenda(entrada: unknown): SessaoDaAgenda {
  const v = z
    .object({
      id: z.string().min(1),
      salonId: z.string().min(1),
      nome: z.string().min(1),
      papel: z.enum(['gestor', 'recepcionista', 'profissional']),
      profissionalId: z.string().nullable().optional(),
      salao: z.object({ slug: z.string().optional() }).nullable().optional(),
    })
    .parse(entrada)
  return { id: v.id, salonId: v.salonId, nome: v.nome, papel: v.papel, profissionalId: v.profissionalId ?? null, slug: v.salao?.slug ?? null }
}

/** Atendimento da profissional (`GET /api/profissional/agenda`): sem preço, sem divisão. */
const itemDaProfissional = z.object({
  id: z.string().min(1),
  horario: z.string().regex(/^\d{2}:\d{2}$/),
  data: z.string(),
  cliente: z.string(),
  clienteTelefone: z.string().optional().catch(undefined),
  servico: z.string(),
  servicoId: z.string().min(1),
  status: z.string().min(1),
  observacoes: z.string().nullable().optional().catch(undefined),
  duracaoMinutos: z.number().int().positive().optional().catch(undefined),
  adicionais: z.array(z.object({ id: z.string().min(1), nome: z.string() })).catch([]),
})

export const diaDaProfissionalSchema = z.object({ agendamentos: z.array(itemDaProfissional) })

export type DiaDaProfissional = z.infer<typeof diaDaProfissionalSchema>
export type AtendimentoDaProfissional = DiaDaProfissional['agendamentos'][number]

export function decodificarDiaDaProfissional(entrada: unknown): DiaDaProfissional {
  return diaDaProfissionalSchema.parse(entrada)
}
