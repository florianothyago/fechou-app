/**
 * Fábrica de chaves do TanStack Query.
 *
 * Regras (cartão dados-ao-vivo, regra 2): o `salaoId` é sempre o primeiro item da chave
 * e nenhuma tela escreve chave à mão. Formato: `[salaoId, dominio, recurso, ...parametros]`.
 *
 * Cada recurso é uma função que monta a chave completa e tem `.prefixo(salaoId)` para
 * invalidar todas as variações (ex.: todos os dias da agenda). `familia.todas(salaoId)`
 * cobre a família inteira. O TanStack Query casa chaves por prefixo, então
 * `invalidateQueries({ queryKey: qk.agenda.dia.prefixo(salaoId) })` atinge `qk.agenda.dia(salaoId, '2026-10-29')`.
 *
 * Só as famílias citadas no cartão existem aqui; telas novas acrescentam recursos neste arquivo.
 */

/** Parâmetro serializável de chave (data, período, filtro). */
export type ParametroDeChave = string | number | boolean | null | { readonly [campo: string]: string | number | boolean | null }

export type ChaveDoSalao = readonly [salaoId: string, dominio: string, ...resto: readonly unknown[]]

type ChaveDeFamilia<D extends string> = readonly [salaoId: string, dominio: D]

export type RecursoDeChave<D extends string, R extends string, P extends readonly ParametroDeChave[]> = {
  (salaoId: string, ...parametros: P): readonly [string, D, R, ...P]
  /** Prefixo que casa com toda chave deste recurso, para invalidação. */
  prefixo(salaoId: string): readonly [string, D, R]
}

function recurso<D extends string, R extends string, P extends readonly ParametroDeChave[] = readonly []>(
  dominio: D,
  nome: R,
): RecursoDeChave<D, R, P> {
  const montar = (salaoId: string, ...parametros: P) => [salaoId, dominio, nome, ...parametros] as const
  return Object.assign(montar, {
    prefixo: (salaoId: string) => [salaoId, dominio, nome] as const,
  })
}

function todas<D extends string>(dominio: D) {
  return (salaoId: string): ChaveDeFamilia<D> => [salaoId, dominio] as const
}

export const qk = {
  /** Escopo do salão inteiro (ex.: limpar o cache ao trocar de salão). */
  salao: (salaoId: string) => [salaoId] as const,

  inicio: {
    todas: todas('inicio'),
    painel: recurso('inicio', 'painel'),
    /** Rotina do dia (`GET /api/agenda/hoje`). O parâmetro é a data civil pedida, ou `'hoje'` quando o servidor escolhe. */
    hoje: recurso<'inicio', 'hoje', readonly [data: string]>('inicio', 'hoje'),
    /** Prontidão do salão (`GET /api/onboarding/status`): decide se o assistente inicial abre sobre o Início. */
    onboarding: recurso('inicio', 'onboarding'),
  },
  agenda: {
    todas: todas('agenda'),
    dia: recurso<'agenda', 'dia', readonly [data: string]>('agenda', 'dia'),
    semana: recurso<'agenda', 'semana', readonly [semana: string]>('agenda', 'semana'),
    /** Grade por profissional (`GET /api/agenda-grid`), usada pela agenda da gestora no celular. */
    grade: recurso<'agenda', 'grade', readonly [data: string]>('agenda', 'grade'),
    /** Balcão do dia ampliado (`GET /api/agenda/hoje?data=`): lacunas, equipe e espera da Agenda e do Início da profissional. */
    balcao: recurso<'agenda', 'balcao', readonly [data: string]>('agenda', 'balcao'),
    /** Dia da profissional logada (`GET /api/profissional/agenda?data=`). */
    profissionalDia: recurso<'agenda', 'profissional-dia', readonly [data: string]>('agenda', 'profissional-dia'),
    /** Intervalo da profissional logada (`GET /api/profissional/agenda?inicio=&fim=`), usado pelo Histórico. */
    profissionalIntervalo: recurso<'agenda', 'profissional-intervalo', readonly [inicio: string, fim: string]>('agenda', 'profissional-intervalo'),
    /** Horários livres de uma profissional num dia (`GET /api/agenda/disponibilidade`), para "Quando". */
    horarios: recurso<'agenda', 'horarios', readonly [profissionalId: string, data: string, duracaoMin: number]>('agenda', 'horarios'),
    /** Serviços e adicionais para marcar (`GET /api/agenda/publica?slug=`), o mesmo para gestora, recepção e profissional. */
    catalogo: recurso('agenda', 'catalogo'),
    /** Clientes para marcar horário: gestora lê `/api/clientes`; profissional busca em `/api/profissional/clientes?q=`. */
    clientesParaMarcar: recurso<'agenda', 'clientes-para-marcar', readonly [filtro: string]>('agenda', 'clientes-para-marcar'),
  },
  clientes: {
    todas: todas('clientes'),
    lista: recurso<'clientes', 'lista', readonly [filtro: ParametroDeChave]>('clientes', 'lista'),
    ficha: recurso<'clientes', 'ficha', readonly [clienteId: string]>('clientes', 'ficha'),
  },
  financeiro: {
    todas: todas('financeiro'),
    /** "Visão geral" do Financeiro. */
    painel: recurso<'financeiro', 'painel', readonly [periodo: ParametroDeChave]>('financeiro', 'painel'),
    dia: recurso<'financeiro', 'dia', readonly [data: string]>('financeiro', 'dia'),
    despesas: recurso<'financeiro', 'despesas', readonly [periodo: ParametroDeChave]>('financeiro', 'despesas'),
    repasses: recurso<'financeiro', 'repasses', readonly [periodo: ParametroDeChave]>('financeiro', 'repasses'),
    /** Resultado do mês (`GET /api/financeiro/mes?mes=`), por competência. */
    mes: recurso<'financeiro', 'mes', readonly [mes: string]>('financeiro', 'mes'),
  },
  /** Ganhos da profissional logada (a profissional vem da sessão, não da chave). */
  ganhos: {
    todas: todas('ganhos'),
    resumo: recurso<'ganhos', 'resumo', readonly [periodo: ParametroDeChave]>('ganhos', 'resumo'),
  },
  mensagens: {
    todas: todas('mensagens'),
    lista: recurso<'mensagens', 'lista', readonly [filtro: ParametroDeChave]>('mensagens', 'lista'),
  },
  /** Configurações da gestora (UI-08). `secao` é `salao | horarios | agenda-online | mensagens | dinheiro`. */
  configuracoes: {
    todas: todas('configuracoes'),
    secao: recurso<'configuracoes', 'secao', readonly [secao: string]>('configuracoes', 'secao'),
    historico: recurso('configuracoes', 'historico'),
    pendencias: recurso('configuracoes', 'pendencias'),
    equipe: recurso('configuracoes', 'equipe'),
    acessos: recurso('configuracoes', 'acessos'),
    escala: recurso<'configuracoes', 'escala', readonly [profissionalId: string]>('configuracoes', 'escala'),
    /** Folgas e férias por data a partir de `desde` (FID-02). */
    ausencias: recurso<'configuracoes', 'ausencias', readonly [desde: string]>('configuracoes', 'ausencias'),
  },
  /** Cadastros da gestora (UI-01): serviços, réguas compartilhadas e equipe. */
  cadastros: {
    todas: todas('cadastros'),
    adicionais: recurso('cadastros', 'adicionais'),
    servicos: recurso('cadastros', 'servicos'),
    reguas: recurso('cadastros', 'reguas'),
    profissionais: recurso('cadastros', 'profissionais'),
  },
  notificacoes: {
    todas: todas('notificacoes'),
    lista: recurso('notificacoes', 'lista'),
  },
} as const
