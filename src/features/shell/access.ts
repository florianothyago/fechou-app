import type { Role } from '@/lib/authz'

/**
 * Quem pode ver cada tela e quais itens cada papel enxerga na navegação.
 *
 * A moldura só REFLETE o papel que o servidor devolveu em `GET /api/auth/me`. A autorização real
 * é do proxy (`src/proxy.ts`) e do `authz` do servidor; aqui o corte serve para não mostrar item
 * proibido e para trocar a tela por "sem acesso" quando a URL é aberta direto.
 */

export type ShellId =
  | 'inicio'
  | 'agenda'
  | 'clientes'
  | 'mensagens'
  | 'financeiro'
  | 'cadastros'
  | 'configuracoes'
  | 'ganhos'
  | 'historico'
  | 'perfil'

/** `href: null` = a tela ainda não existe: o item aparece desabilitado com "em breve", nunca como link quebrado. */
export interface ShellRoute {
  id: ShellId
  label: string
  href: string | null
}

const rota = (id: ShellId, label: string, href: string | null): ShellRoute => ({ id, label, href })

export const ROTAS = {
  inicio: rota('inicio', 'Início', '/'),
  agenda: rota('agenda', 'Agenda', '/agenda'),
  clientes: rota('clientes', 'Clientes', '/clientes'),
  mensagens: rota('mensagens', 'Mensagens', null),
  financeiro: rota('financeiro', 'Financeiro', '/financeiro'),
  cadastros: rota('cadastros', 'Cadastros', '/cadastros'),
  configuracoes: rota('configuracoes', 'Configurações', '/configuracoes'),
  // Profissional: o Início dela é o portal `/profissional`, não o `/` da gestora.
  inicioProfissional: rota('inicio', 'Início', '/profissional'),
  // Agenda da profissional (M2.UI-PRO-AGENDA): tela própria, nunca aponta para o `/agenda` da gestão.
  agendaProfissional: rota('agenda', 'Agenda', '/profissional/agenda'),
  // Ganhos da profissional (M4.UI-PRO-GANHOS).
  ganhos: rota('ganhos', 'Ganhos', '/profissional/ganhos'),
  historico: rota('historico', 'Histórico', '/profissional/agendamentos'),
  perfil: rota('perfil', 'Perfil', '/profissional/perfil'),
} as const

export interface BarraCelular {
  esquerda: readonly ShellRoute[]
  /** Botão central: Início (lab v3.js `Nav`: "o app sempre abre nele, para profissional e gestora"). */
  centro: ShellRoute
  direita: readonly ShellRoute[]
}

/**
 * Barra inferior do celular. Fonte visual: lab `v3.js` NAVS e as capturas `pro-01` / `gm-01`.
 *
 * DIVERGÊNCIA registrada no handoff: a spec UI-00.D e a tarefa escrevem a barra da profissional como
 * "Início · Agenda · [Marcar] · Ganhos · Perfil", mas a captura `pro-01` e o lab mostram
 * "Agenda · Ganhos · [Início] · Histórico · Perfil". Seguimos o lab (verdade visual); trocar é editar só este `case`.
 */
export function barraCelular(papel: Role): BarraCelular {
  const r = ROTAS
  if (papel === 'profissional') {
    return { esquerda: [r.agendaProfissional, r.ganhos], centro: r.inicioProfissional, direita: [r.historico, r.perfil] }
  }
  // Gestora: Agenda · Clientes · [Início] · Mensagens · Financeiro. Recepcionista: sem Financeiro (BR-AUT-007).
  return {
    esquerda: [r.agenda, r.clientes],
    centro: r.inicio,
    direita: papel === 'recepcionista' ? [r.mensagens] : [r.mensagens, r.financeiro],
  }
}

/** Atalhos do topo no celular (a barra inferior só tem 5 lugares). Profissional e recepcionista: nenhum. */
export function atalhosTopoCelular(papel: Role): readonly ShellRoute[] {
  return papel === 'gestor' ? [ROTAS.cadastros, ROTAS.configuracoes] : []
}

/** Barra lateral do computador. Fonte: lab `v3-desk.js` `Side` (recepcionista sem Financeiro, Cadastros e Configurações). */
export function barraLateral(papel: Role): readonly ShellRoute[] {
  const r = ROTAS
  if (papel === 'gestor') return [r.inicio, r.agenda, r.clientes, r.mensagens, r.financeiro, r.cadastros, r.configuracoes]
  if (papel === 'recepcionista') return [r.inicio, r.agenda, r.clientes, r.mensagens]
  return [r.inicioProfissional, r.historico, r.perfil]
}

// ---------------------------------------------------------------------------------------------
// Rotas
// ---------------------------------------------------------------------------------------------

const PAPEIS_GESTAO: readonly Role[] = ['gestor']
const PAPEIS_BALCAO: readonly Role[] = ['gestor', 'recepcionista']

/** Telas autenticadas que ganham moldura, com os papéis que podem vê-las (espelha `src/lib/authz.ts` e DEC-027). */
const TELAS: ReadonlyArray<{ prefixo: string; exato?: boolean; papeis: readonly Role[] }> = [
  { prefixo: '/', exato: true, papeis: PAPEIS_BALCAO },
  { prefixo: '/agenda', papeis: PAPEIS_BALCAO },
  { prefixo: '/clientes', papeis: PAPEIS_BALCAO },
  { prefixo: '/financeiro', papeis: PAPEIS_GESTAO },
  { prefixo: '/cadastros', papeis: PAPEIS_GESTAO },
  { prefixo: '/configuracoes', papeis: PAPEIS_GESTAO },
  { prefixo: '/dashboard', papeis: PAPEIS_GESTAO },
  { prefixo: '/profissional', papeis: ['profissional'] },
]

function casa(pathname: string, prefixo: string, exato?: boolean): boolean {
  if (exato) return pathname === prefixo
  return pathname === prefixo || pathname.startsWith(`${prefixo}/`)
}

/** `/{slug}/agendar` e `/{slug}/reagendar/...` são páginas públicas do salão, mesmo que o slug seja `agenda`. */
function ehPaginaPublicaDoSalao(pathname: string): boolean {
  return /^\/[^/]+\/agendar\/?$/.test(pathname) || /^\/[^/]+\/reagendar(?:\/|$)/.test(pathname)
}

function limpar(pathname: string): string {
  const semBusca = pathname.split(/[?#]/)[0] ?? '/'
  return semBusca.length > 1 ? semBusca.replace(/\/+$/, '') : semBusca || '/'
}

/** Só as telas autenticadas do app ganham moldura; login, convite, onboarding, reserva pública e `/dev/*` ficam de fora. */
export function ehTelaComMoldura(pathname: string): boolean {
  const p = limpar(pathname)
  if (ehPaginaPublicaDoSalao(p)) return false
  return TELAS.some((t) => casa(p, t.prefixo, t.exato))
}

/** `true` quando o papel pode ver a rota. Rota fora da tabela não recebe moldura, então não passa por aqui. */
export function papelPodeVer(papel: Role, pathname: string): boolean {
  const p = limpar(pathname)
  const tela = TELAS.find((t) => casa(p, t.prefixo, t.exato))
  return tela ? tela.papeis.includes(papel) : true
}

/** Para onde o papel volta quando a tela é proibida. */
export function inicioDoPapel(papel: Role): string {
  return papel === 'profissional' ? '/profissional' : '/'
}

/** Item ativo: `/` e `/profissional` só no caminho exato; os demais por prefixo de segmento. */
export function rotaAtiva(item: ShellRoute, pathname: string): boolean {
  if (!item.href) return false
  const p = limpar(pathname)
  if (item.href === '/' || item.href === '/profissional') return p === item.href
  return p === item.href || p.startsWith(`${item.href}/`)
}
