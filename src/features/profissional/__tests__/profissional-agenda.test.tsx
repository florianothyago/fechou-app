// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { corpoMe, definirTela, hojeBase, instalarRede, meDe, renderizar } from '../../../../tests/helpers/ui/apoio'
import { opcoesDeBloqueio } from '../screens/bloquear-horario'
import { AgendaProfissionalPage } from '../screens/agenda-profissional'
import { InicioProfissionalPage } from '../screens/inicio-profissional'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/profissional' }))

const eu = { ...corpoMe('profissional'), nome: 'Bruna Lima', profissionalId: 'p-bruna' }
const proprio = () => {
  const h = hojeBase()
  const bruna = { id: 'p-bruna', nome: 'Bruna Lima' }
  return {
    ...h,
    naEspera: [],
    emAtendimento: [],
    proximas: [{ agendamentoId: 'ag-1', cliente: { id: 'c-carla', nome: 'Carla Mendes', faltasRecentes: 2, primeiraVisita: false, temCuidado: true }, profissional: bruna, servico: { id: 's', nome: 'Coloração' }, horario: '2026-10-28T10:30', duracaoMin: 90, status: 'agendado' }],
    lacunas: [{ profissional: bruna, inicio: '2026-10-28T10:20', fim: '2026-10-28T10:30', minutos: 10 }, { profissional: bruna, inicio: '2026-10-28T12:00', fim: '2026-10-28T13:30', minutos: 90 }, { profissional: bruna, inicio: '2026-10-28T15:00', fim: '2026-10-28T16:30', minutos: 90 }],
  }
}
const dia = { agendamentos: [
  { id: 'ag-1', horario: '10:30', data: '2026-10-28', cliente: 'Carla Mendes', clienteTelefone: '47999990000', servico: 'Coloração', servicoId: 's', status: 'agendado', duracaoMinutos: 90, adicionais: [], preco: 170 },
  { id: 'ag-9', horario: '14:00', data: '2026-10-28', cliente: 'Íris Campos', servico: 'Escova', servicoId: 's2', status: 'agendado', duracaoMinutos: 45, adicionais: [] },
] }

beforeEach(() => {
  definirTela(false)
  sessionStorage.clear()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Início da profissional', () => {
  it('mostra a próxima cliente com cuidado e faltas, e Chegou · começar chama chegada e depois iniciar', async () => {
    const chamadas = instalarRede({
      'GET /api/auth/me': { status: 200, body: eu },
      'GET /api/agenda/hoje': { status: 200, body: proprio() },
      'GET /api/profissional/agenda?data=2026-10-28': { status: 200, body: dia },
      'POST /api/agenda/ag-1/chegada': { status: 200, body: { id: 'ag-1', status: 'agendado', chegadaEm: '2026-10-28T13:20:00.000Z', iniciadoEm: null } },
      'POST /api/agenda/ag-1/iniciar': { status: 200, body: { id: 'ag-1', status: 'em_atendimento', chegadaEm: '2026-10-28T13:20:00.000Z', iniciadoEm: '2026-10-28T13:20:00.000Z' } },
    })
    renderizar(<InicioProfissionalPage />)
    const cartao = await screen.findByRole('region', { name: 'A seguir' })
    expect(within(cartao).getByText('Carla Mendes')).toBeTruthy()
    expect(within(cartao).getByText(/cuidado registrado/)).toBeTruthy()
    expect(within(cartao).getByText(/faltou 2 vezes/)).toBeTruthy()
    expect(document.body.textContent).toContain('Seus ganhos hoje')
    fireEvent.click(within(cartao).getByRole('button', { name: 'Chegou · começar' }))
    await waitFor(() => expect(chamadas.filter((c) => c.metodo === 'POST').map((c) => c.url)).toEqual(['/api/agenda/ag-1/chegada', '/api/agenda/ag-1/iniciar']))
  })

  it('cliente que já está na espera: só Começar (sem registrar chegada de novo)', async () => {
    const h = { ...proprio(), naEspera: [] as unknown[] }
    h.naEspera = [{ agendamentoId: 'ag-1', cliente: h.proximas[0].cliente, profissional: h.proximas[0].profissional, servico: h.proximas[0].servico, horario: '2026-10-28T10:30', chegadaEm: '2026-10-28T13:14:00.000Z', esperaMin: 6 }]
    instalarRede({
      'GET /api/auth/me': { status: 200, body: eu },
      'GET /api/agenda/hoje': { status: 200, body: h },
      'GET /api/profissional/agenda?data=2026-10-28': { status: 200, body: dia },
    })
    renderizar(<InicioProfissionalPage />)
    expect(await screen.findByRole('button', { name: 'Começar' })).toBeTruthy()
  })

  it('erro no dia não vira "nada a seguir"', async () => {
    instalarRede({ 'GET /api/auth/me': { status: 200, body: eu }, 'GET /api/agenda/hoje': { status: 500, body: { erro: 'x' } } })
    renderizar(<InicioProfissionalPage />)
    expect(await screen.findByText('Não foi possível carregar o seu dia')).toBeTruthy()
    expect(screen.queryByText('Nada a seguir hoje')).toBeNull()
  })

  it('INT-05: exibe ganhos reais do dia no ProHero e serviço/horários reais no CartaoEmAtendimento, sem textos fixos do lab', async () => {
    const h = {
      ...proprio(),
      emAtendimento: [
        {
          agendamentoId: 'ag-atend',
          cliente: { id: 'c-carla', nome: 'Carla Mendes', faltasRecentes: 0, primeiraVisita: false, temCuidado: false },
          profissional: { id: 'p-bruna', nome: 'Bruna Lima' },
          servico: { id: 's-aud', nome: 'Serviço de Auditoria' },
          iniciadoEm: '2026-10-28T13:15:00.000Z',
          previstoFim: '2026-10-28T11:45:00',
        },
      ],
    }
    instalarRede({
      'GET /api/auth/me': { status: 200, body: eu },
      'GET /api/agenda/hoje': { status: 200, body: h },
      'GET /api/profissional/agenda?data=2026-10-28': { status: 200, body: dia },
      'GET /api/profissional/ganhos?periodo=dia&ref=2026-10-28': {
        status: 200,
        body: {
          periodo: { de: '2026-10-28', ate: '2026-10-28' },
          total: 0,
          comissoes: 0,
          gorjetas: 0,
          atendimentos: 0,
          serie: [{ data: '2026-10-28', total: 0 }],
          recibos: [],
          saldoAPagar: 0,
          proximoRepasse: null,
        },
      },
    })
    renderizar(<InicioProfissionalPage />)
    const emAtend = await screen.findByRole('region', { name: 'Em atendimento' })
    expect(within(emAtend).getByText('Serviço de Auditoria')).toBeTruthy()
    expect(within(emAtend).getByText('10:15')).toBeTruthy()
    expect(within(emAtend).getByText('termina ≈ 11:45')).toBeTruthy()
    expect(screen.queryByText('Coloração + Hidratação')).toBeNull()
    expect(document.body.textContent).not.toContain('40,00')
    expect(document.body.textContent).not.toContain('Até 18h ≈')
  })

  it('exibe pílula real "Até o fim do dia ≈" quando previsaoAteFimDoDia supera o total realizado', async () => {
    instalarRede({
      'GET /api/auth/me': { status: 200, body: eu },
      'GET /api/agenda/hoje': { status: 200, body: proprio() },
      'GET /api/profissional/agenda?data=2026-10-28': { status: 200, body: dia },
      'GET /api/profissional/ganhos?periodo=dia&ref=2026-10-28': {
        status: 200,
        body: {
          periodo: { de: '2026-10-28', ate: '2026-10-28' },
          total: 95,
          comissoes: 95,
          gorjetas: 0,
          atendimentos: 2,
          previstoRestanteHoje: 125,
          previsaoAteFimDoDia: 220,
          atendimentosTotaisDia: 5,
          serie: [{ data: '2026-10-28', total: 95 }],
          recibos: [],
          saldoAPagar: 95,
          proximoRepasse: null,
        },
      },
    })
    renderizar(<InicioProfissionalPage />)
    expect(await screen.findByText(/Até o fim do dia ≈ R\$ 220,00/)).toBeTruthy()
    expect(screen.getByText('2 de 5 atendimentos')).toBeTruthy()
  })
})

describe('Início da profissional: divulgar e WhatsApp (THY-60)', () => {
  const perfil = {
    profissional: { id: 'p-bruna', nome: 'Bruna Lima' }, salao: { nome: 'Salão Teste' }, linkPessoal: '/salao-teste/bruna',
    especialidade: null, escala: [], resumo: { servicosVinculados: [] },
  }
  const rede = (extra: Record<string, { status: number; body?: unknown }> = {}) => {
    const h = proprio()
    h.proximas[0] = { ...h.proximas[0], cliente: { ...h.proximas[0].cliente, telefone: '5547999990000' } as never }
    return instalarRede({
      'GET /api/auth/me': { status: 200, body: eu },
      'GET /api/agenda/hoje': { status: 200, body: h },
      'GET /api/profissional/agenda?data=2026-10-28': { status: 200, body: dia },
      'GET /api/profissional/me': { status: 200, body: perfil },
      ...extra,
    })
  }
  const botao = async () => {
    const b = await screen.findByRole('button', { name: /Divulgar/ })
    await waitFor(() => expect(b.hasAttribute('disabled')).toBe(false))
    return b
  }

  it('compartilha o link pessoal pelo aparelho', async () => {
    const share = vi.fn(async () => {})
    vi.stubGlobal('navigator', { ...window.navigator, onLine: true, share })
    rede()
    renderizar(<InicioProfissionalPage />)
    fireEvent.click(await botao())
    await waitFor(() => expect(share).toHaveBeenCalledWith({ title: 'Reserve comigo', url: `${window.location.origin}/salao-teste/bruna` }))
  })

  it('sem compartilhar no aparelho copia o link e avisa', async () => {
    const writeText = vi.fn(async () => {})
    vi.stubGlobal('navigator', { onLine: true, userAgent: 'x', clipboard: { writeText } })
    const aviso = vi.spyOn(toast, 'success')
    rede()
    renderizar(<InicioProfissionalPage />)
    fireEvent.click(await botao())
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/salao-teste/bruna`))
    await waitFor(() => expect(aviso).toHaveBeenCalledWith(expect.stringContaining('Link copiado')))
  })

  it('se o link não carregou, o toque avisa o erro e busca de novo', async () => {
    const aviso = vi.spyOn(toast, 'error')
    const chamadas = rede({ 'GET /api/profissional/me': { status: 500, body: { erro: 'x' } } })
    renderizar(<InicioProfissionalPage />)
    const b = await botao()
    const antes = chamadas.filter((c) => c.url === '/api/profissional/me').length
    fireEvent.click(b)
    await waitFor(() => expect(chamadas.filter((c) => c.url === '/api/profissional/me').length).toBeGreaterThan(antes))
    expect(aviso).toHaveBeenCalledWith(expect.stringContaining('Não foi possível pegar o seu link'))
  })

  it('WhatsApp da próxima cliente não repete o 55', async () => {
    rede()
    renderizar(<InicioProfissionalPage />)
    const link = await screen.findByRole('link', { name: 'WhatsApp' })
    expect(link.getAttribute('href')).toBe('https://wa.me/5547999990000')
  })
})

describe('Agenda da profissional', () => {
  it('só a agenda dela, com livres para encaixar e sem dinheiro', async () => {
    instalarRede({
      'GET /api/auth/me': { status: 200, body: eu },
      'GET /api/agenda/hoje': { status: 200, body: proprio() },
      'GET /api/profissional/agenda?data=2026-10-28': { status: 200, body: dia },
    })
    renderizar(<AgendaProfissionalPage />)
    expect(await screen.findByText('Íris Campos')).toBeTruthy()
    expect(document.querySelector('[data-slot="pro-resumo-dia"]')!.textContent).toContain('2 atendimentos')
    expect(screen.getByRole('button', { name: /Livre das 12:00 às 13:30. Encaixar/ })).toBeTruthy()
    expect(document.querySelector('[data-slot="pro-resumo-dia"]')!.textContent).toContain('Cabelo')
  })
})

describe('Bloquear horário', () => {
  it('oferece Agora · 30 min só se cabe e as próximas faixas livres', () => {
    const opcoes = opcoesDeBloqueio(proprio() as never, 'p-bruna', 12 * 60 + 5)
    expect(opcoes.map((o) => o.titulo)).toEqual(['Agora · 30 min', '15:00–16:00'])
    expect(opcoes[0].titulo).toBe('Agora · 30 min')
    expect(meDe('profissional').papel).toBe('profissional')
  })
})
