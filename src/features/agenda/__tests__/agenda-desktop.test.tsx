// @vitest-environment jsdom
import { cancelamentoSobreLivre } from '../components/grade-do-dia'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { corpoMe, definirTela, hojeBase, instalarRede, meDe, renderizar } from '../../../../tests/helpers/ui/apoio'
import { calcularDestino, faixasLivresLocais, blocosDa } from '../model/agenda-model'
import { AgendaDesktop } from '../screens/agenda-desktop'
import { PainelRemarcar } from '../screens/painel-remarcar'

let paramsDaUrl = new URLSearchParams()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/agenda', useSearchParams: () => paramsDaUrl }))

const ag = (id: string, cliente: string, hora: string, fim: string, status = 'agendado', servico = 'Corte') => {
  const min = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3))
  return { id, slotInicio: min(hora), slotFim: min(fim), cliente, servico, adicionais: [], status, observacoes: null, preco: 80, duracaoMinutos: min(fim) - min(hora), hora }
}
const grade = () => ({
  dataISO: '2026-10-28',
  horaAbertura: '08:00',
  horaFechamento: '20:00',
  profissionais: [
    { profissionalId: 'p-bruna', nome: 'Bruna Lima', agendamentos: [ag('b2', 'Carla Mendes', '10:30', '12:00', 'agendado', 'Coloração'), ag('b3', 'Débora Souza', '13:30', '14:15')] },
    { profissionalId: 'p-camila', nome: 'Camila Souza', agendamentos: [ag('c1', 'Gabi Fontes', '09:30', '10:30', 'em_atendimento', 'Manicure'), ag('c2', 'Íris Campos', '14:00', '14:45')] },
  ],
})
const BASE = {
  'GET /api/auth/me': { status: 200, body: corpoMe('gestor') },
  'GET /api/agenda/hoje': { status: 200, body: hojeBase() },
  'GET /api/agenda-grid?data=2026-10-28': { status: 200, body: grade() },
  'GET /api/agenda/publica?slug=salao-teste': { status: 200, body: { servicos: [{ id: 's-esc', nome: 'Escova', precoBase: 80, duracaoMinutos: 45 }, { id: 's-long', nome: 'Progressiva', precoBase: 300, duracaoMinutos: 180 }] } },
}

beforeEach(() => {
  definirTela(true)
  sessionStorage.clear()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('modelo da Agenda do balcão', () => {
  it('arraste: arredonda para 15 min, troca de coluna e prende no expediente', () => {
    const origem = { colunaIdx: 0, inicio: 600, duracao: 60 }
    const base = { origem, larguraColuna: 200, totalColunas: 3, abertura: 480, fechamento: 1200 }
    expect(calcularDestino({ ...base, deltaX: 0, deltaY: 32 })).toEqual({ colunaIdx: 0, inicio: 630 })
    expect(calcularDestino({ ...base, deltaX: 210, deltaY: 0 })).toEqual({ colunaIdx: 1, inicio: 600 })
    expect(calcularDestino({ ...base, deltaX: 9999, deltaY: -9999 })).toEqual({ colunaIdx: 2, inicio: 480 })
    expect(calcularDestino({ ...base, deltaX: 0, deltaY: 9999 }).inicio).toBe(1140)
  })

  it('cancelado sobre horário livre vira faixa estreita; sem livre embaixo, não', () => {
    const faixas = [{ inicio: 930, fim: 1020 }]
    expect(cancelamentoSobreLivre({ situacao: 'cancelado', inicio: 960, fim: 990 }, faixas)).toBe(true)
    expect(cancelamentoSobreLivre({ situacao: 'nao_compareceu', inicio: 960, fim: 990 }, faixas)).toBe(true)
    expect(cancelamentoSobreLivre({ situacao: 'cancelado', inicio: 1020, fim: 1050 }, faixas)).toBe(false)
    expect(cancelamentoSobreLivre({ situacao: 'agendado', inicio: 960, fim: 990 }, faixas)).toBe(false)
  })

  it('faixas livres locais: mínimo de 30 min, nada antes de agora', () => {
    const blocos = grade().profissionais.flatMap(blocosDa)
    const f = faixasLivresLocais(blocos, 'p-bruna', 480, 1200, 620)
    expect(f.map((x) => [x.inicio, x.fim])).toEqual([[720, 810], [855, 1200]])
  })
})

describe('Agenda do balcão no computador', () => {
  it('colunas por profissional, livres para encaixe e nenhum valor em dinheiro', async () => {
    instalarRede(BASE)
    renderizar(<AgendaDesktop me={meDe('recepcionista')} />)
    expect(await screen.findByText('Carla Mendes')).toBeTruthy()
    expect(screen.getByRole('heading', { name: /Hoje, 28 out/ })).toBeTruthy()
    expect(document.querySelectorAll('[data-slot="agenda-coluna"]').length).toBe(2)
    expect(document.querySelector('[data-slot="agenda-agora"]')).toBeTruthy()
    // lacuna do servidor da Camila 11:00–14:00
    expect(screen.getByRole('button', { name: /Camila, livre das 11:00 às 14:00/ })).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/R\$|80,00/)
  })

  it('Início manda ?acao=chegou-sem-horario e a Agenda já abre o painel', async () => {
    paramsDaUrl = new URLSearchParams('acao=chegou-sem-horario')
    instalarRede(BASE)
    renderizar(<AgendaDesktop me={meDe('recepcionista')} />)
    expect(await screen.findByRole('dialog', { name: 'Chegou sem horário' })).toBeTruthy()
    paramsDaUrl = new URLSearchParams()
  })

  it('encaixe na lacuna abre Marcar horário com a hora e serviço que não cabe desabilitado', async () => {
    instalarRede({ ...BASE, 'GET /api/agenda/disponibilidade?slug=salao-teste&profissionalId=p-camila&data=2026-10-28&duracaoServico=45': { status: 200, body: { slots: ['11:00'] } } })
    renderizar(<AgendaDesktop me={meDe('gestor')} />)
    fireEvent.click(await screen.findByRole('button', { name: /Camila, livre das 11:00 às 14:00/ }))
    const painel = await screen.findByRole('dialog')
    expect(within(painel).getByText('encaixe às 11:00')).toBeTruthy()
    expect(await within(painel).findByRole('button', { name: /Escova · 45 min/ })).toBeTruthy()
    // 180 min cabe exatamente na faixa de 3h
    expect((within(painel).getByRole('button', { name: /Progressiva · 3h$/ }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('semana: abre a visão com ocupação e clicar no dia volta para o Dia', async () => {
    const semana = { inicio: '2026-10-28', fim: '2026-11-04', timeZone: 'America/Sao_Paulo', dias: [
      { data: '2026-10-28', fechado: false, atendimentos: 6, ocupacaoPct: 72, porProfissional: [{ profissionalId: 'p-bruna', nome: 'Bruna Lima', atendimentos: 6, ocupacaoPct: 72 }] },
      { data: '2026-11-01', fechado: true, atendimentos: 0, ocupacaoPct: 0, porProfissional: [] },
    ] }
    instalarRede({ ...BASE, 'GET /api/agenda/semana?inicio=2026-10-28': { status: 200, body: semana } })
    renderizar(<AgendaDesktop me={meDe('gestor')} />)
    await screen.findByText('Carla Mendes')
    fireEvent.click(screen.getByRole('radio', { name: 'Semana' }))
    const celula = await screen.findByRole('button', { name: /Bruna, Hoje, 28 out: 72% ocupada/ })
    fireEvent.click(celula)
    expect(await screen.findByText('Carla Mendes')).toBeTruthy()
  })

  it('INT-04: recepcionista busca cliente existente no balcão e agenda com clienteId sem duplicar cadastro', async () => {
    const chamadas = instalarRede({
      ...BASE,
      'GET /api/auth/me': { status: 200, body: corpoMe('recepcionista') },
      'GET /api/clientes': {
        status: 200,
        body: {
          itens: [
            { id: 'cli-existente', nome: 'Carla Mendes', telefone: '47999991111' },
            { id: 'cli-outra', nome: 'Kátia Moura', telefone: '47999992222' },
          ],
          nextCursor: null,
        },
      },
      'GET /api/agenda/disponibilidade?slug=salao-teste&profissionalId=p-camila&data=2026-10-28&duracaoServico=45': {
        status: 200,
        body: { slots: ['11:00'] },
      },
      'POST /api/agenda': { status: 201, body: { id: 'ag-novo', cliente: 'Carla Mendes', horario: '2026-10-28T11:00:00' } },
    })
    renderizar(<AgendaDesktop me={meDe('recepcionista')} />)
    fireEvent.click(await screen.findByRole('button', { name: /Camila, livre das 11:00 às 14:00/ }))
    const painel = await screen.findByRole('dialog')
    const campoBusca = within(painel).getByRole('searchbox', { name: 'Buscar cliente' }) as HTMLInputElement
    expect(campoBusca.disabled).toBe(false)

    fireEvent.change(campoBusca, { target: { value: 'Carla' } })
    fireEvent.click(await within(painel).findByRole('button', { name: /Carla Mendes/ }))
    fireEvent.click(await within(painel).findByRole('button', { name: /Escova · 45 min/ }))
    fireEvent.click(within(painel).getByRole('button', { name: 'Marcar · 11:00' }))

    await waitFor(() => expect(chamadas.some((c) => c.metodo === 'POST' && c.url === '/api/agenda')).toBe(true))
    const post = chamadas.find((c) => c.metodo === 'POST' && c.url === '/api/agenda')!
    expect(JSON.parse(post.corpo!)).toMatchObject({
      profissionalId: 'p-camila',
      servicoId: 's-esc',
      dataHora: '2026-10-28T11:00:00',
      clienteId: 'cli-existente',
    })
    expect(JSON.parse(post.corpo!).clienteNovo).toBeUndefined()
  })
})

describe('Remarcar com confirmação', () => {
  const bloco = blocosDa(grade().profissionais[1])[1] // Íris 14:00–14:45
  const props = { me: meDe('gestor'), profissionais: [{ id: 'p-bruna', nome: 'Bruna Lima' }, { id: 'p-camila', nome: 'Camila Souza' }], hoje: '2026-10-28', agoraMin: 620 }

  it('só grava ao confirmar e envia o destino do arraste', async () => {
    const chamadas = instalarRede({
      ...BASE,
      'GET /api/agenda/disponibilidade?slug=salao-teste&profissionalId=p-bruna&data=2026-10-28&duracaoServico=45': { status: 200, body: { slots: [] } },
      'PUT /api/agenda/reagendar': { status: 200, body: { ok: true } },
    })
    renderizar(<PainelRemarcar {...props} pedido={{ bloco, dataAtual: '2026-10-28', destino: { profissionalId: 'p-bruna', data: '2026-10-28', hora: '15:30' } }} onClose={vi.fn()} />)
    const painel = await screen.findByRole('dialog')
    expect(within(painel).getByText('15:30–16:15')).toBeTruthy()
    expect(chamadas.some((c) => c.metodo === 'PUT')).toBe(false)
    fireEvent.click(within(painel).getByRole('button', { name: 'Remarcar' }))
    await waitFor(() => expect(chamadas.some((c) => c.metodo === 'PUT')).toBe(true))
    const put = chamadas.find((c) => c.metodo === 'PUT')!
    expect(JSON.parse(put.corpo!)).toEqual({ agendamentoId: 'c2', novaDataHora: '2026-10-28T15:30', profissionalId: 'p-bruna' })
  })

  it('conflito 409: explica, não fecha e nada some da agenda', async () => {
    instalarRede({
      ...BASE,
      'GET /api/agenda/disponibilidade?slug=salao-teste&profissionalId=p-bruna&data=2026-10-28&duracaoServico=45': { status: 200, body: { slots: [] } },
      'PUT /api/agenda/reagendar': { status: 409, body: { erro: 'Conflito', code: 'CONFLICT' } },
    })
    const fechar = vi.fn()
    renderizar(<PainelRemarcar {...props} pedido={{ bloco, dataAtual: '2026-10-28', destino: { profissionalId: 'p-bruna', data: '2026-10-28', hora: '10:30' } }} onClose={fechar} />)
    const painel = await screen.findByRole('dialog')
    fireEvent.click(within(painel).getByRole('button', { name: 'Remarcar' }))
    expect(await within(painel).findByText(/esse horário já está ocupado. Nada mudou/)).toBeTruthy()
    expect(fechar).not.toHaveBeenCalled()
  })
})
