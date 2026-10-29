// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { FakeEventSource, evento } from '@/features/shared/live/__tests__/fake-event-source'
import { InicioDesktop } from '../inicio-desktop'
import { InicioPage } from '../inicio-page'
import { corpoMe, definirTela, hojeBase, instalarRede, meDe, renderizar } from './apoio'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/' }))

beforeEach(() => {
  definirTela(true)
  sessionStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const HOJE = 'GET /api/agenda/hoje'

describe('Início do computador: rotina do dia', () => {
  it('mostra abrir, durante e fechar o dia, na espera com minutos, próximas chegadas, oportunidades e amanhã', async () => {
    instalarRede({ [HOJE]: { status: 200, body: hojeBase() } })
    renderizar(<InicioDesktop me={meDe()} />)

    expect(await screen.findByRole('heading', { name: 'Bom dia, Rose' })).toBeTruthy()
    expect(screen.getByText('Quarta, 28 de outubro')).toBeTruthy()

    // Três momentos da rotina; "Durante o dia" é o atual às 10:20.
    expect(screen.getByRole('heading', { name: 'Abrir o dia' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Fechar o dia' })).toBeTruthy()
    const durante = screen.getByRole('heading', { name: 'Durante o dia' }).closest('section')!
    expect(durante.getAttribute('data-atual')).toBe('true')
    expect(within(durante).getByText('agora')).toBeTruthy()
    expect(within(durante).getByText('1 cliente na espera')).toBeTruthy()
    expect(within(durante).getByText('2 horários livres hoje')).toBeTruthy()

    // Na espera, com os minutos e a situação da profissional.
    const espera = screen.getByRole('heading', { name: 'Na espera' }).closest('section')!
    expect(within(espera).getByText('Carla Mendes')).toBeTruthy()
    expect(within(espera).getByText(/chegou há 6 min · 10:30 com Bruna · ela está livre/)).toBeTruthy()
    expect(within(espera).getByRole('button', { name: 'Começar atendimento de Carla Mendes' })).toBeTruthy()

    // Próximas chegadas: "Chegou" só em quem ainda não chegou; falta recente aparece como etiqueta.
    const proximas = screen.getByRole('heading', { name: /Próximas chegadas/ }).closest('section')!
    expect(within(proximas).getByRole('button', { name: 'Kátia Moura chegou' })).toBeTruthy()
    expect(within(proximas).queryByRole('button', { name: 'Carla Mendes chegou' })).toBeNull()
    expect(within(proximas).getByText('2 faltas')).toBeTruthy()
    expect(within(proximas).getByRole('link', { name: 'Ver agenda' }).getAttribute('href')).toBe('/agenda')

    // Oportunidades e amanhã.
    const oportunidades = screen.getByRole('heading', { name: 'Oportunidades' }).closest('section')!
    expect(within(oportunidades).getByText('Dani · 10:30–11:00')).toBeTruthy()
    expect(within(oportunidades).getByText('3h livres')).toBeTruthy()
    const amanha = document.querySelector('[data-slot="inicio-amanha"]')!
    expect(amanha.textContent).toContain('Amanhã · quinta, 29')
    expect(amanha.textContent).toContain('34 atendimentos')
    expect(amanha.textContent).toContain('primeiro às 09:00')
  })

  it('não mostra nenhum valor em dinheiro, para gestora nem para recepcionista', async () => {
    for (const papel of ['gestor', 'recepcionista'] as const) {
      instalarRede({ [HOJE]: { status: 200, body: hojeBase() } })
      const { unmount } = renderizar(<InicioDesktop me={meDe(papel, 'Ana Paula')} />)
      await screen.findByRole('heading', { name: 'Bom dia, Ana' })
      expect(document.body.textContent).not.toMatch(/R\$|reais|previstos|recebido/i)
      unmount()
      vi.unstubAllGlobals()
    }
  })

  it('"Chegou" envia o comando com chave de idempotência e a cliente passa para Na espera sem recarregar', async () => {
    const depois = hojeBase()
    depois.naEspera = [
      ...depois.naEspera,
      { agendamentoId: 'ag-2', cliente: { id: 'c-katia', nome: 'Kátia Moura' }, profissional: { id: 'p-dani', nome: 'Dani Alves' }, servico: { id: 's-prog', nome: 'Progressiva' }, horario: '2026-10-28T11:00', chegadaEm: '2026-10-28T13:21:00.000Z', esperaMin: 0 },
    ]
    let chegou = false
    const chamadas = instalarRede({
      [HOJE]: () => ({ status: 200, body: chegou ? depois : hojeBase() }),
      'POST /api/agenda/ag-2/chegada': () => {
        chegou = true
        return { status: 200, body: { id: 'ag-2', status: 'agendado', chegadaEm: '2026-10-28T13:21:00.000Z', iniciadoEm: null } }
      },
    })
    renderizar(<InicioDesktop me={meDe()} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Kátia Moura chegou' }))

    await waitFor(() => expect(screen.getByRole('button', { name: 'Começar atendimento de Kátia Moura' })).toBeTruthy())
    expect(screen.queryByRole('button', { name: 'Kátia Moura chegou' })).toBeNull()
    const envio = chamadas.find((c) => c.metodo === 'POST')!
    expect(envio.cabecalhos.get('Idempotency-Key')).toMatch(/^[A-Za-z0-9:_-]{1,200}$/)
    expect(chamadas.filter((c) => c.url === '/api/agenda/hoje').length).toBeGreaterThanOrEqual(2)
  })

  it('"Começar" inicia o atendimento pelo comando', async () => {
    const chamadas = instalarRede({
      [HOJE]: { status: 200, body: hojeBase() },
      'POST /api/agenda/ag-1/iniciar': { status: 200, body: { id: 'ag-1', status: 'em_atendimento', chegadaEm: '2026-10-28T13:14:00.000Z', iniciadoEm: '2026-10-28T13:21:00.000Z' } },
    })
    renderizar(<InicioDesktop me={meDe()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Começar atendimento de Carla Mendes' }))
    await waitFor(() => expect(chamadas.some((c) => c.metodo === 'POST' && c.url === '/api/agenda/ag-1/iniciar')).toBe(true))
  })

  it('chegada em outro aparelho aparece sem recarregar (evento ao vivo invalida o Início)', async () => {
    FakeEventSource.reset()
    const depois = hojeBase()
    depois.naEspera = [...depois.naEspera, { agendamentoId: 'ag-3', cliente: { id: 'c-debora', nome: 'Débora Souza' }, profissional: { id: 'p-bruna', nome: 'Bruna Lima' }, servico: { id: 's-esc', nome: 'Escova' }, horario: '2026-10-28T13:30', chegadaEm: '2026-10-28T13:22:00.000Z', esperaMin: 1 }]
    let versao = 0
    instalarRede({ [HOJE]: () => ({ status: 200, body: versao ? depois : hojeBase() }) })
    renderizar(<InicioDesktop me={meDe()} />, { aoVivo: FakeEventSource.factory })

    await screen.findByRole('heading', { name: 'Na espera' })
    expect(screen.queryByRole('button', { name: 'Começar atendimento de Débora Souza' })).toBeNull()

    versao = 1
    act(() => {
      FakeEventSource.last.open()
      FakeEventSource.last.message(evento('atendimento.chegada'))
    })
    expect(await screen.findByRole('button', { name: 'Começar atendimento de Débora Souza' })).toBeTruthy()
  })

  it('erro de leitura não esconde o cabeçalho nem a busca e oferece tentar de novo', async () => {
    let falha = true
    instalarRede({ [HOJE]: () => (falha ? { status: 500 } : { status: 200, body: hojeBase() }) })
    renderizar(<InicioDesktop me={meDe()} />)

    const alerta = await screen.findByRole('alert')
    expect(alerta.textContent).toContain('Não foi possível carregar o dia')
    expect(screen.getByRole('heading', { name: 'Olá, Rose' })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Buscar cliente ou atendimento/ })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Marcar horário' }).getAttribute('href')).toBe('/agenda')
    // Erro nunca vira "agenda vazia".
    expect(screen.queryByText('Ninguém esperando')).toBeNull()

    falha = false
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('heading', { name: 'Abrir o dia' })).toBeTruthy()
  })
})

describe('Detalhe do atendimento (painel lateral)', () => {
  it('abre com Chegou e faltas recentes; Esc fecha', async () => {
    instalarRede({ [HOJE]: { status: 200, body: hojeBase() } })
    renderizar(<InicioDesktop me={meDe()} />)

    fireEvent.click(await screen.findByText('Débora Souza'))
    const painel = await screen.findByRole('dialog')
    expect(within(painel).getByText('13:30–14:15 · com Bruna Lima')).toBeTruthy()
    expect(within(painel).getByRole('button', { name: 'Chegou' })).toBeTruthy()
    expect(within(painel).getByRole('button', { name: 'Não veio' })).toBeTruthy()
    expect(within(painel).getByText('2 faltas recentes')).toBeTruthy()
    expect(within(painel).getByText('Vale confirmar a presença na véspera.')).toBeTruthy()

    fireEvent.keyDown(painel, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('quem está na espera mostra "Chegou há N min" e Começar', async () => {
    instalarRede({ [HOJE]: { status: 200, body: hojeBase() } })
    renderizar(<InicioDesktop me={meDe()} />)
    const espera = (await screen.findByRole('heading', { name: 'Na espera' })).closest('section')!
    fireEvent.click(within(espera).getByText('Carla Mendes'))
    const painel = await screen.findByRole('dialog')
    expect(within(painel).getByText('Chegou há 6 min')).toBeTruthy()
    expect(within(painel).getByText('esperando Bruna')).toBeTruthy()
    expect(within(painel).getByRole('button', { name: 'Começar' })).toBeTruthy()
    expect(within(painel).queryByRole('button', { name: 'Chegou' })).toBeNull()
  })

  it('"Não veio" grava pelo comando PUT /api/agenda/no-show', async () => {
    const chamadas = instalarRede({
      [HOJE]: { status: 200, body: hojeBase() },
      'PUT /api/agenda/no-show': { status: 200, body: { ok: true, status: 'nao_compareceu' } },
    })
    renderizar(<InicioDesktop me={meDe()} />)
    fireEvent.click(await screen.findByText('Débora Souza'))
    const painel = await screen.findByRole('dialog')
    fireEvent.click(within(painel).getByRole('button', { name: 'Não veio' }))
    await waitFor(() => expect(chamadas.some((c) => c.metodo === 'PUT' && c.url === '/api/agenda/no-show')).toBe(true))
    const envio = chamadas.find((c) => c.metodo === 'PUT')!
    expect(JSON.parse(envio.corpo ?? '{}')).toEqual({ agendamentoId: 'ag-3' })
  })

  it('"Chegou" recusado (409) explica e não some com a cliente', async () => {
    instalarRede({
      [HOJE]: { status: 200, body: hojeBase() },
      'POST /api/agenda/ag-2/chegada': { status: 409 },
    })
    renderizar(<InicioDesktop me={meDe()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Kátia Moura chegou' }))
    expect((await screen.findByText(/O atendimento mudou/)).getAttribute('role')).toBe('alert')
    expect(screen.getByRole('button', { name: 'Kátia Moura chegou' })).toBeTruthy()
  })
})

describe('InicioPage', () => {
  it('abre o Início da recepcionista a partir da sessão, sem consultar o assistente inicial', async () => {
    const chamadas = instalarRede({
      'GET /api/auth/me': { status: 200, body: corpoMe('recepcionista') },
      [HOJE]: { status: 200, body: hojeBase() },
    })
    renderizar(<InicioPage />)
    expect(await screen.findByRole('heading', { name: 'Bom dia, Rose' })).toBeTruthy()
    expect(chamadas.some((c) => c.url === '/api/onboarding/status')).toBe(false)
  })

  it('gestora com salão completo não vê o assistente inicial', async () => {
    instalarRede({
      'GET /api/auth/me': { status: 200, body: corpoMe('gestor') },
      [HOJE]: { status: 200, body: hojeBase() },
      'GET /api/onboarding/status': { status: 200, body: { completo: true } },
    })
    renderizar(<InicioPage />)
    await screen.findByRole('heading', { name: 'Bom dia, Rose' })
    expect(screen.queryByText('Servico')).toBeNull()
  })
})
