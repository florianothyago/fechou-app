// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { corpoMe, definirTela, hojeBase, instalarRede, meDe, renderizar } from '../../../../tests/helpers/ui/apoio'
import { InicioPage } from '@/features/inicio/inicio-page'
import { GestoraInicio } from '../screens/inicio-celular'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/' }))

const HOJE = 'GET /api/agenda/hoje'

beforeEach(() => {
  definirTela(false)
  sessionStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Início da gestora no celular', () => {
  it('mostra saudação, Recebido hoje da gestora, pendências, equipe e próximos como no lab gm-01', async () => {
    instalarRede({ [HOJE]: { status: 200, body: hojeBase() } })
    renderizar(<GestoraInicio me={meDe()} />)

    expect(await screen.findByRole('heading', { name: 'Bom dia, Rose' })).toBeTruthy()
    expect(screen.getByText(/Qua, 28 out/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Configurações' }).getAttribute('href')).toBe('/configuracoes')
    expect(screen.getByRole('link', { name: 'Cadastros' }).getAttribute('href')).toBe('/cadastros')

    const indicadores = document.querySelector('[data-slot="gm-indicadores"]')!
    const recebido = within(indicadores as HTMLElement).getByRole('link', { name: /Recebido hoje/ })
    expect(recebido.getAttribute('href')).toBe('/financeiro')
    expect(within(recebido).getByText('R$ 124,57')).toBeTruthy()
    expect(recebido.textContent).toMatch(/de R\$\s1\.070 previstos/)
    expect(within(indicadores as HTMLElement).getByText('Atendimentos fechados')).toBeTruthy()
    expect(within(indicadores as HTMLElement).getByText('1 atendendo · 2 livres')).toBeTruthy()
    // "Precisa de você": a cliente na espera + a cliente com faltas recentes.
    expect(within(indicadores as HTMLElement).getByText('Precisa de você')).toBeTruthy()

    // Três visões no controle segmentado.
    const visoes = screen.getByRole('radiogroup', { name: 'Visão do dia' })
    expect(within(visoes).getAllByRole('radio').map((r) => r.textContent)).toEqual(['Pendências2', 'Equipe4', 'Próximos3'])
    expect(screen.getByText('Carla está na espera')).toBeTruthy()
    expect(screen.getByText(/Débora com faltas recentes/)).toBeTruthy()

    fireEvent.click(within(visoes).getByRole('radio', { name: /Equipe/ }))
    expect(screen.getByText('Atendendo Gabi · até 11:00')).toBeTruthy()
    expect(screen.getByText('Livre · Carla às 10:30')).toBeTruthy()

    fireEvent.click(within(visoes).getByRole('radio', { name: /Próximos/ }))
    expect(screen.getByText('Kátia Moura')).toBeTruthy()
    expect(screen.getByText('em 40 min')).toBeTruthy()

    expect(screen.getByText('Dani livre 10:30–11:00')).toBeTruthy()
  })

  it('recepcionista no celular vê Na espera, sem valores financeiros e sem atalhos administrativos (BR-AUT-007)', async () => {
    const semDinheiro = hojeBase()
    delete semDinheiro.dinheiro
    instalarRede({ [HOJE]: { status: 200, body: semDinheiro } })
    renderizar(<GestoraInicio me={meDe('recepcionista', 'Ana Paula')} />)

    expect(await screen.findByRole('heading', { name: 'Bom dia, Ana' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Configurações' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Cadastros' })).toBeNull()

    const indicadores = document.querySelector('[data-slot="gm-indicadores"]')!
    expect(within(indicadores as HTMLElement).getByText('Na espera')).toBeTruthy()
    expect(within(indicadores as HTMLElement).getByText('a mais antiga há 6 min')).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/R\$|previstos|recebido/i)
  })

  it('ações de computador aparecem como aviso, não como botão', async () => {
    instalarRede({ [HOJE]: { status: 200, body: hojeBase() } })
    renderizar(<GestoraInicio me={meDe()} />)
    const aviso = (await screen.findByText('Marcar e bloquear horário ficam no computador')).closest('[role="note"]')!
    expect(aviso.querySelector('button, a')).toBeNull()
    expect(screen.queryByRole('button', { name: /marcar horário|bloquear/i })).toBeNull()
  })

  it('"Começar" da pendência inicia o atendimento pelo comando e atualiza sem recarregar', async () => {
    const depois = { ...hojeBase(), naEspera: [] }
    let comecou = false
    const chamadas = instalarRede({
      [HOJE]: () => ({ status: 200, body: comecou ? depois : hojeBase() }),
      'POST /api/agenda/ag-1/iniciar': () => {
        comecou = true
        return { status: 200, body: { id: 'ag-1', status: 'em_atendimento', chegadaEm: '2026-10-28T13:14:00.000Z', iniciadoEm: '2026-10-28T13:21:00.000Z' } }
      },
    })
    renderizar(<GestoraInicio me={meDe()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Começar atendimento de Carla Mendes' }))
    await waitFor(() => expect(screen.queryByText('Carla está na espera')).toBeNull())
    expect(chamadas.find((c) => c.metodo === 'POST')!.cabecalhos.get('Idempotency-Key')).toBeTruthy()
  })

  it('dia sem pendência mostra "Tudo em dia"', async () => {
    const hoje = hojeBase()
    hoje.naEspera = []
    hoje.proximas = hoje.proximas.map((p) => ({ ...p, cliente: { ...p.cliente, faltasRecentes: 0 } }))
    instalarRede({ [HOJE]: { status: 200, body: hoje } })
    renderizar(<GestoraInicio me={meDe()} />)
    expect(await screen.findByText('Nenhuma pendência no salão. Bom trabalho!')).toBeTruthy()
  })

  it('erro de leitura mantém o cabeçalho e nunca vira zero', async () => {
    instalarRede({ [HOJE]: { status: 500 } })
    renderizar(<GestoraInicio me={meDe()} />)
    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível carregar o dia')
    expect(screen.getByRole('heading', { name: 'Olá, Rose' })).toBeTruthy()
    expect(screen.queryByText('Tudo em dia')).toBeNull()
  })
})

describe('InicioPage escolhe o layout pela largura', () => {
  it('celular: Início de bolso; computador: rotina do dia', async () => {
    instalarRede({ 'GET /api/auth/me': { status: 200, body: corpoMe('recepcionista') }, [HOJE]: { status: 200, body: hojeBase() } })
    definirTela(false)
    const celular = renderizar(<InicioPage />)
    await screen.findByRole('heading', { name: 'Bom dia, Rose' })
    expect(document.querySelector('[data-slot="gestora-inicio"]')).toBeTruthy()
    expect(document.querySelector('[data-slot="inicio-desktop"]')).toBeNull()
    celular.unmount()

    definirTela(true)
    renderizar(<InicioPage />)
    await screen.findByRole('heading', { name: 'Bom dia, Rose' })
    expect(document.querySelector('[data-slot="inicio-desktop"]')).toBeTruthy()
  })
})
