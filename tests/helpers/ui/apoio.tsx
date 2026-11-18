// Apoio dos testes de componente do Início: dados de exemplo no formato do contrato, `fetch` simulado
// e moldura mínima (QueryProvider, canal ao vivo opcional). Não é um teste.
import * as React from 'react'
import { QueryClient } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { vi } from 'vitest'

import { installDomStubs } from '@/components/v3/__tests__/harness'
import { LiveEventsProvider } from '@/features/shared/live'
import { QueryProvider } from '@/features/shared/query'
import type { ShellMe } from '@/features/shell/hooks/shell-session'
import type { Hoje } from '@/features/agenda/api/hoje-contract'

export const SALAO = 'salao-1'

export function meDe(papel: ShellMe['papel'] = 'gestor', nome = 'Rose Almeida'): ShellMe {
  return { id: 'u1', salonId: SALAO, nome, papel, salaoNome: 'Salão Teste' }
}

/** Corpo de `GET /api/auth/me` (o que a moldura decodifica). */
export function corpoMe(papel: ShellMe['papel'] = 'gestor') {
  return {
    id: 'u1',
    salonId: SALAO,
    nome: 'Rose Almeida',
    email: 'rose@salao.test',
    papel,
    profissionalId: null,
    profissional: null,
    salao: { nome: 'Salão Teste', slug: 'salao-teste' },
  }
}

const ref = (id: string, nome: string) => ({ id, nome })
/** Cliente do dia no formato ampliado de `/hoje` (indicadores desligados por padrão). */
export const cliente = (
  id: string,
  nome: string,
  extra: { faltasRecentes?: number; primeiraVisita?: boolean; temCuidado?: boolean; cuidado?: string | null; telefone?: string | null } = {},
) => ({
  id,
  nome,
  faltasRecentes: extra.faltasRecentes ?? 0,
  primeiraVisita: extra.primeiraVisita ?? false,
  temCuidado: extra.temCuidado ?? false,
  cuidado: extra.cuidado ?? null,
  telefone: extra.telefone ?? null,
})

/** Dia 28/10/2026, 10:20 em São Paulo (13:20 UTC), no formato de `GET /api/agenda/hoje`. */
export function hojeBase(): Hoje {
  const bruna = ref('p-bruna', 'Bruna Lima')
  const camila = ref('p-camila', 'Camila Souza')
  const dani = ref('p-dani', 'Dani Alves')
  return {
    data: '2026-10-28',
    timeZone: 'America/Sao_Paulo',
    agora: '2026-10-28T13:20:00.000Z',
    ocupacaoPct: 36,
    dinheiro: { recebido: 124.57, previsto: 945.43, previstoDia: 1070 },
    resumoHoje: { semConfirmar: 3, primeiraVisita: 2, comCuidado: [{ clienteNome: 'Carla Mendes', texto: 'Couro cabeludo sensível' }] },
    equipe: [
      { profissional: bruna, status: 'livre', proximoHorario: '2026-10-28T10:30', atendimentosHoje: 4 },
      { profissional: camila, status: 'atendendo', proximoHorario: '2026-10-28T14:00', atendimentosHoje: 3 },
      { profissional: dani, status: 'livre', proximoHorario: '2026-10-28T11:00', atendimentosHoje: 2 },
      { profissional: ref('p-lia', 'Lia Rocha'), status: 'folga', proximoHorario: null, atendimentosHoje: 0 },
    ],
    resumo: { total: 10, concluidos: 1, cancelados: 0, naoCompareceu: 1 },
    naEspera: [
      {
        agendamentoId: 'ag-1',
        cliente: cliente('c-carla', 'Carla Mendes', { temCuidado: true, cuidado: 'Couro cabeludo sensível' }),
        profissional: bruna,
        servico: ref('s-col', 'Coloração'),
        horario: '2026-10-28T10:30',
        chegadaEm: '2026-10-28T13:14:00.000Z',
        esperaMin: 6,
      },
    ],
    emAtendimento: [
      {
        agendamentoId: 'ag-0',
        cliente: cliente('c-gabi', 'Gabi Fontes'),
        profissional: camila,
        servico: ref('s-man', 'Manicure'),
        iniciadoEm: '2026-10-28T12:30:00.000Z',
        previstoFim: '2026-10-28T11:00',
      },
    ],
    proximas: [
      { agendamentoId: 'ag-1', cliente: cliente('c-carla', 'Carla Mendes', { temCuidado: true, cuidado: 'Couro cabeludo sensível' }), profissional: bruna, servico: ref('s-col', 'Coloração'), horario: '2026-10-28T10:30', duracaoMin: 90, status: 'agendado', confirmacao: 'confirmada' },
      { agendamentoId: 'ag-2', cliente: cliente('c-katia', 'Kátia Moura'), profissional: dani, servico: ref('s-prog', 'Progressiva'), horario: '2026-10-28T11:00', duracaoMin: 120, status: 'agendado', confirmacao: 'confirmada' },
      { agendamentoId: 'ag-3', cliente: cliente('c-debora', 'Débora Souza', { faltasRecentes: 2, telefone: '5547999990000' }), profissional: bruna, servico: ref('s-esc', 'Escova'), horario: '2026-10-28T13:30', duracaoMin: 45, status: 'agendado', confirmacao: 'pendente' },
      { agendamentoId: 'ag-4', cliente: cliente('c-iris', 'Íris Campos', { primeiraVisita: true }), profissional: camila, servico: ref('s-mani', 'Manicure'), horario: '2026-10-28T14:00', duracaoMin: 45, status: 'agendado', confirmacao: 'pendente' },
    ],
    lacunas: [
      { profissional: dani, inicio: '2026-10-28T10:30', fim: '2026-10-28T11:00', minutos: 30 },
      { profissional: camila, inicio: '2026-10-28T11:00', fim: '2026-10-28T14:00', minutos: 180 },
    ],
    amanha: { total: 34, ocupacaoPct: 78, semConfirmar: 6, primeiraVisita: 2, primeiro: '2026-10-29T09:00', porProfissional: [{ profissional: bruna, total: 5 }, { profissional: camila, total: 3 }] },
  }
}

export interface Chamada {
  url: string
  metodo: string
  cabecalhos: Headers
  corpo: string | null
}

export type Resposta = { status: number; body?: unknown }
export type Rotas = Record<string, Resposta | ((chamada: Chamada) => Resposta | Promise<Resposta>)>

/**
 * `fetch` simulado por "MÉTODO caminho" (ex.: `GET /api/agenda/hoje`, `POST /api/agenda/ag-2/chegada`).
 * Rota não listada derruba o teste: nenhuma chamada escondida.
 */
export function instalarRede(rotas: Rotas) {
  const chamadas: Chamada[] = []
  const falso = async (entrada: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(entrada)
    const metodo = (init.method ?? 'GET').toUpperCase()
    const chamada: Chamada = { url, metodo, cabecalhos: new Headers(init.headers), corpo: typeof init.body === 'string' ? init.body : null }
    chamadas.push(chamada)
    const rota = rotas[`${metodo} ${url}`]
    if (!rota) throw new Error(`fetch inesperado: ${metodo} ${url}`)
    const { status, body } = typeof rota === 'function' ? await rota(chamada) : rota
    return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  }
  vi.stubGlobal('fetch', vi.fn(falso))
  return chamadas
}

/** `true` = tela de computador (>= 1024 px). */
export function definirTela(computador: boolean) {
  installDomStubs()
  ;(window as unknown as { matchMedia: unknown }).matchMedia = (media: string) => ({
    matches: computador && media.includes('1024px'),
    media,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  })
}

export function novoCliente() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } })
}

export function renderizar(ui: React.ReactElement, opcoes: { cliente?: QueryClient; aoVivo?: React.ComponentProps<typeof LiveEventsProvider>['createEventSource'] } = {}) {
  const cliente = opcoes.cliente ?? novoCliente()
  const conteudo = opcoes.aoVivo ? (
    <LiveEventsProvider salaoId={SALAO} createEventSource={opcoes.aoVivo} coalesceMs={0}>
      {ui}
    </LiveEventsProvider>
  ) : (
    ui
  )
  return { cliente, ...render(<QueryProvider client={cliente}>{conteudo}</QueryProvider>) }
}
