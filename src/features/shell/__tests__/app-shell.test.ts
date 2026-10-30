// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { definirTela, instalarFetch, me, moldura, novoCliente } from './harness'

let caminho = '/'
vi.mock('next/navigation', () => ({
  usePathname: () => caminho,
  useRouter: () => ({ push() {}, replace() {}, prefetch() {} }),
}))

const SEM_NOTIFICACOES = { status: 404 }

function abrir(path: string, papel: 'gestor' | 'profissional' | 'recepcionista', computador: boolean) {
  caminho = path
  definirTela(computador)
  const chamadas = instalarFetch({
    '/api/auth/me': { status: 200, body: me(papel) },
    '/api/notificacoes': SEM_NOTIFICACOES,
  })
  render(moldura(novoCliente()))
  return chamadas
}

beforeEach(() => {
  caminho = '/'
})
afterEach(cleanup)

describe('moldura: navegação por papel', () => {
  it('gestora no computador: barra lateral com todos os módulos; Mensagens fica "em breve"', async () => {
    abrir('/agenda', 'gestor', true)
    const nav = await screen.findByRole('navigation', { name: 'Módulos' })
    for (const nome of ['Início', 'Agenda', 'Clientes', 'Financeiro', 'Cadastros', 'Configurações']) {
      expect(within(nav).getByRole('link', { name: new RegExp(nome) })).toBeTruthy()
    }
    const mensagens = within(nav).getByRole('button', { name: 'Mensagens, em breve' })
    expect(mensagens.getAttribute('aria-disabled')).toBe('true')
    expect(within(nav).queryByRole('link', { name: /Mensagens/ })).toBeNull()
    expect(within(nav).getByRole('link', { name: /Agenda/ }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByText('Conteúdo da página')).toBeTruthy()
  })

  it('recepcionista no computador: mesma barra, sem Financeiro, Cadastros e Configurações', async () => {
    abrir('/', 'recepcionista', true)
    const nav = await screen.findByRole('navigation', { name: 'Módulos' })
    expect(within(nav).getByRole('link', { name: /Início/ })).toBeTruthy()
    expect(within(nav).getByRole('link', { name: /Agenda/ })).toBeTruthy()
    expect(within(nav).getByRole('link', { name: /Clientes/ })).toBeTruthy()
    for (const proibido of [/Financeiro/, /Cadastros/, /Configurações/]) {
      expect(within(nav).queryByText(proibido)).toBeNull()
    }
  })

  it('profissional no celular: barra inferior própria e nenhum item de gestão', async () => {
    abrir('/profissional', 'profissional', false)
    const nav = await screen.findByRole('navigation', { name: 'Navegação' })
    expect(within(nav).getByRole('link', { name: 'Início' }).getAttribute('href')).toBe('/profissional')
    expect(within(nav).getByRole('link', { name: 'Início' }).getAttribute('aria-current')).toBe('page')
    expect(within(nav).getByRole('link', { name: /Histórico/ }).getAttribute('href')).toBe('/profissional/agendamentos')
    expect(within(nav).getByRole('link', { name: /Perfil/ }).getAttribute('href')).toBe('/profissional/perfil')
    expect(within(nav).getByRole('link', { name: /Agenda/ }).getAttribute('href')).toBe('/profissional/agenda')
    expect(within(nav).getByRole('link', { name: /Ganhos/ }).getAttribute('href')).toBe('/profissional/ganhos')
    for (const proibido of [/Clientes/, /Financeiro/, /Mensagens/]) expect(within(nav).queryByText(proibido)).toBeNull()
    expect(screen.queryByRole('navigation', { name: 'Módulos' })).toBeNull()
  })

  it('gestora no celular: Agenda · Clientes · Início · Mensagens · Financeiro e atalhos no topo', async () => {
    abrir('/clientes', 'gestor', false)
    const nav = await screen.findByRole('navigation', { name: 'Navegação' })
    expect(within(nav).getByRole('link', { name: /Agenda/ }).getAttribute('href')).toBe('/agenda')
    expect(within(nav).getByRole('link', { name: /Clientes/ }).getAttribute('aria-current')).toBe('page')
    expect(within(nav).getByRole('link', { name: 'Início' }).getAttribute('href')).toBe('/')
    expect(within(nav).getByRole('button', { name: 'Mensagens, em breve' })).toBeTruthy()
    expect(within(nav).getByRole('link', { name: /Financeiro/ }).getAttribute('href')).toBe('/financeiro')
    expect(screen.getByRole('link', { name: 'Configurações' }).getAttribute('href')).toBe('/configuracoes')
    expect(screen.getByRole('link', { name: 'Cadastros' }).getAttribute('href')).toBe('/cadastros')
  })

  it('recepcionista no celular não ganha atalhos de dinheiro', async () => {
    abrir('/agenda', 'recepcionista', false)
    const nav = await screen.findByRole('navigation', { name: 'Navegação' })
    expect(within(nav).queryByText(/Financeiro/)).toBeNull()
    expect(screen.queryByRole('link', { name: 'Configurações' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Cadastros' })).toBeNull()
  })

  it('alvos de toque: itens da barra do celular têm pelo menos 44 px (classe min-h-11/min-w-11)', async () => {
    abrir('/', 'gestor', false)
    const nav = await screen.findByRole('navigation', { name: 'Navegação' })
    const itens = [...within(nav).getAllByRole('link'), ...within(nav).getAllByRole('button')]
    expect(itens.length).toBe(5)
    for (const item of itens) {
      const ehCentral = item.className.includes('size-[60px]')
      expect(ehCentral || (item.className.includes('min-h-11') && item.className.includes('min-w-11'))).toBe(true)
    }
  })
})

describe('moldura: rota proibida para o papel', () => {
  it('recepcionista abrindo /financeiro direto vê "sem acesso" e a página nem é montada', async () => {
    abrir('/financeiro', 'recepcionista', true)
    expect(await screen.findByRole('heading', { name: 'Sem acesso a esta tela' })).toBeTruthy()
    expect(screen.queryByText('Conteúdo da página')).toBeNull()
    expect(screen.getByRole('link', { name: 'Voltar ao início' }).getAttribute('href')).toBe('/')
    expect(screen.queryByText(/Financeiro/)).toBeNull()
  })

  it('profissional abrindo a raiz da gestora vê "sem acesso" com volta para o portal', async () => {
    abrir('/', 'profissional', false)
    expect(await screen.findByRole('heading', { name: 'Sem acesso a esta tela' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar ao início' }).getAttribute('href')).toBe('/profissional')
  })

  it('papel permitido vê a página; o conteúdo só monta depois de /api/auth/me', async () => {
    abrir('/financeiro', 'gestor', true)
    expect(screen.queryByText('Conteúdo da página')).toBeNull()
    expect(await screen.findByText('Conteúdo da página')).toBeTruthy()
  })
})

describe('moldura: rotas e erros', () => {
  it('login, onboarding e reserva pública passam sem moldura e sem chamar /api/auth/me', () => {
    for (const p of ['/login', '/onboarding', '/salao/agendar', '/dev/kit']) {
      cleanup()
      const chamadas = abrir(p, 'gestor', true)
      expect(screen.getByText('Conteúdo da página')).toBeTruthy()
      expect(screen.queryByRole('navigation')).toBeNull()
      expect(chamadas).toEqual([])
    }
  })

  it('falha de rede ao ler a sessão mostra erro com "Tentar de novo" e nenhuma navegação', async () => {
    caminho = '/'
    definirTela(true)
    instalarFetch({ '/api/auth/me': { status: 500 } })
    render(moldura(novoCliente()))
    const alerta = await screen.findByRole('alert')
    expect(alerta.textContent).toContain('Não foi possível abrir o app')
    expect(screen.getByRole('button', { name: /Tentar de novo/ })).toBeTruthy()
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(screen.queryByText('Conteúdo da página')).toBeNull()
  })

  it('sessão expirada (401) leva ao login em vez de mostrar erro técnico', async () => {
    caminho = '/'
    definirTela(false)
    instalarFetch({ '/api/auth/me': { status: 401 } })
    render(moldura(novoCliente()))
    expect(await screen.findByRole('heading', { name: 'Sua sessão expirou' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Entrar' }).getAttribute('href')).toBe('/login')
  })

  it('papel desconhecido vira erro, não vira gestora', async () => {
    caminho = '/'
    definirTela(true)
    instalarFetch({ '/api/auth/me': { status: 200, body: { ...me('gestor'), papel: 'dona' } } })
    render(moldura(novoCliente()))
    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível abrir o app')
    expect(screen.queryByRole('navigation')).toBeNull()
  })

  it('sem /api/eventos (M1.BE-LIVE) e sem EventSource: nenhum erro visível e nenhuma chamada a /api/eventos', async () => {
    const chamadas = abrir('/', 'gestor', true)
    await screen.findByRole('navigation', { name: 'Módulos' })
    await waitFor(() => expect(chamadas).toContain('/api/notificacoes'))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(chamadas.filter((c) => c.includes('/api/eventos'))).toEqual([])
  })
})
