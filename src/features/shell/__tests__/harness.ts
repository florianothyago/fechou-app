// Apoio dos testes da moldura. Os testes são `.test.ts` (o vitest só roda `.test.tsx` em `tests/`),
// então nada aqui usa JSX: os componentes entram por `createElement` (`h`).
import { QueryClient } from '@tanstack/react-query'

import { QueryProvider } from '@/features/shared/query'
import { h, installDomStubs } from '@/components/v3/__tests__/harness'
import { AppShell } from '../screens/app-shell'

export { h } from '@/components/v3/__tests__/harness'

/** Resposta de `GET /api/auth/me` (`MeResult`). */
export function me(papel: 'gestor' | 'profissional' | 'recepcionista', nome = 'Rose') {
  return {
    id: 'u1',
    salonId: 'salao-1',
    nome,
    email: 'rose@salao.test',
    papel,
    profissionalId: papel === 'profissional' ? 'p1' : null,
    profissional: null,
    salao: { nome: 'Salão Teste', slug: 'salao-teste' },
  }
}

type Resposta = { status: number; body?: unknown }
export type Rotas = Record<string, Resposta | (() => Resposta | Promise<Resposta>)>

/** `fetch` falso por caminho. Caminho não listado é erro de teste (nada de chamada escondida). */
export function instalarFetch(rotas: Rotas) {
  const chamadas: string[] = []
  const falso = (entrada: unknown) => {
    const caminho = String(entrada)
    chamadas.push(caminho)
    const rota = rotas[caminho]
    if (!rota) throw new Error(`fetch inesperado: ${caminho}`)
    return Promise.resolve(typeof rota === 'function' ? rota() : rota).then(
      ({ status, body }) => new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }),
    )
  }
  globalThis.fetch = falso as unknown as typeof fetch
  return chamadas
}

/** Largura da tela: `true` = computador (>= 1024 px). */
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

/** Moldura dentro do QueryProvider, com uma página de mentira como filha. */
export function moldura(cliente: QueryClient) {
  return h(QueryProvider, { client: cliente }, h(AppShell, null, h('p', null, 'Conteúdo da página')))
}
