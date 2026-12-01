// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { definirTela, hojeBase, instalarRede, meDe, renderizar } from '../../../../tests/helpers/ui/apoio'
import { GestoraAgenda } from '../screens/agenda-celular'
import { decodificarGrade } from '../api/grade-contract'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/agenda' }))

const HOJE = 'GET /api/agenda/hoje'
const GRADE = 'GET /api/agenda-grid?data=2026-10-28'

function ag(id: string, cliente: string, hora: string, fim: string, status = 'agendado', servico = 'Corte', clienteTelefone = '11987654321') {
  const min = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3))
  return { id, slotInicio: min(hora), slotFim: min(fim), cliente, clienteTelefone, servico, adicionais: [], status, observacoes: null, preco: 80, duracaoMinutos: min(fim) - min(hora), hora }
}

function gradeBase() {
  return {
    salon: 'Salão Teste',
    data: 'quarta-feira, 28 de outubro',
    dataISO: '2026-10-28',
    slots: ['08:00'],
    horaAbertura: '08:00',
    horaFechamento: '20:00',
    profissionais: [
      {
        profissionalId: 'p-bruna',
        nome: 'Bruna Lima',
        tipoVinculo: 'comissionada',
        agendamentos: [
          ag('b1', 'Ana Ribeiro', '09:00', '09:45', 'finalizado'),
          ag('b2', 'Carla Mendes', '10:30', '12:00', 'agendado', 'Coloração'),
          ag('b3', 'Débora Souza', '13:30', '14:15'),
          ag('b4', 'Lia Pires', '15:00', '16:00', 'cancelado'),
        ],
      },
      { profissionalId: 'p-camila', nome: 'Camila Souza', tipoVinculo: 'comissionada', agendamentos: [ag('c1', 'Gabi Fontes', '09:30', '10:30', 'em_atendimento', 'Manicure')] },
      { profissionalId: 'p-dani', nome: 'Dani Alves', tipoVinculo: 'comissionada', agendamentos: [] },
    ],
  }
}

beforeEach(() => {
  definirTela(false)
  sessionStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Agenda da gestora no celular', () => {
  it('mostra uma profissional por vez, com o dia, o resumo, a linha de agora e os livres só como informação', async () => {
    instalarRede({ [HOJE]: { status: 200, body: hojeBase() }, [GRADE]: { status: 200, body: gradeBase() } })
    renderizar(<GestoraAgenda me={meDe()} />)

    expect(await screen.findByRole('heading', { name: 'Agenda' })).toBeTruthy()
    expect(await screen.findByText('Carla Mendes')).toBeTruthy()
    expect(screen.getByText('Quarta, 28 de outubro')).toBeTruthy()

    // Só a Bruna: nada da Camila na tela.
    expect(screen.queryByText('Gabi Fontes')).toBeNull()
    const resumo = document.querySelector('[data-slot="gm-resumo-dia"]')!
    expect(resumo.textContent).toBe('3 atendimentos · Bruna Lima')

    // Dia 28 marcado, hoje com ponto; linha de agora presente (10:20).
    expect(screen.getByRole('button', { name: /Quarta, 28 de outubro, hoje/ }).getAttribute('aria-pressed')).toBe('true')
    expect(document.querySelector('[data-slot="gm-agora"]')).toBeTruthy()

    // Espaços livres aparecem, mas não são botões (marcar horário é do computador); o passado não vira livre.
    const livres = [...document.querySelectorAll('[data-slot="gm-livre"]')].map((e) => e.textContent)
    expect(livres).toEqual(['90 min livres', '345 min livres'])
    expect(document.querySelector('[data-slot="gm-livre"]')!.closest('button')).toBeNull()

    // Botão Adicionar horário no celular
    expect(screen.getByRole('button', { name: 'Adicionar' })).toBeTruthy()

    // Nenhum valor em dinheiro.
    expect(document.body.textContent).not.toMatch(/R\$|previsto/i)
  })

  it('troca de profissional sem recarregar e mantém a escolha', async () => {
    instalarRede({ [HOJE]: { status: 200, body: hojeBase() }, [GRADE]: { status: 200, body: gradeBase() } })
    renderizar(<GestoraAgenda me={meDe()} />)
    await screen.findByText('Carla Mendes')

    const grupo = screen.getByRole('group', { name: 'Profissional' })
    fireEvent.click(within(grupo).getByRole('button', { name: /Camila/ }))
    expect(await screen.findByText('Gabi Fontes')).toBeTruthy()
    expect(screen.queryByText('Carla Mendes')).toBeNull()
    expect(within(grupo).getByRole('button', { name: /Camila/ }).getAttribute('aria-pressed')).toBe('true')
  })

  it('trocar o dia lê a grade do dia escolhido', async () => {
    const chamadas = instalarRede({
      [HOJE]: { status: 200, body: hojeBase() },
      [GRADE]: { status: 200, body: gradeBase() },
      'GET /api/agenda-grid?data=2026-10-29': { status: 200, body: { ...gradeBase(), dataISO: '2026-10-29', profissionais: [{ profissionalId: 'p-bruna', nome: 'Bruna Lima', agendamentos: [ag('b9', 'Marta Dias', '11:00', '12:00')] }] } },
    })
    renderizar(<GestoraAgenda me={meDe()} />)
    await screen.findByText('Carla Mendes')
    fireEvent.click(screen.getByRole('button', { name: /Quinta, 29 de outubro/ }))
    expect(await screen.findByText('Marta Dias')).toBeTruthy()
    expect(chamadas.some((c) => c.url === '/api/agenda-grid?data=2026-10-29')).toBe(true)
    // Em outro dia não há linha de agora.
    expect(document.querySelector('[data-slot="gm-agora"]')).toBeNull()
  })

  it('abre a folha do atendimento e marca "Não veio" pelo comando', async () => {
    const chamadas = instalarRede({
      [HOJE]: { status: 200, body: hojeBase() },
      [GRADE]: { status: 200, body: gradeBase() },
      'PUT /api/agenda/no-show': { status: 200, body: { ok: true, status: 'nao_compareceu' } },
    })
    renderizar(<GestoraAgenda me={meDe()} />)
    fireEvent.click(await screen.findByRole('button', { name: /Débora Souza, 13:30/ }))
    const folha = await screen.findByRole('dialog')
    expect(within(folha).getByText('13:30–14:15 · com Bruna Lima')).toBeTruthy()
    expect(within(folha).getByRole('button', { name: 'Reagendar' })).toBeTruthy()
    expect(within(folha).getByRole('link', { name: 'WhatsApp' })).toHaveProperty('href', 'https://wa.me/5511987654321')
    fireEvent.click(within(folha).getByRole('button', { name: 'Não veio' }))
    await waitFor(() => expect(chamadas.some((c) => c.metodo === 'PUT' && c.url === '/api/agenda/no-show')).toBe(true))
    expect(JSON.parse(chamadas.find((c) => c.metodo === 'PUT')!.corpo ?? '{}')).toEqual({ agendamentoId: 'b3' })
  })

  it.each([['5511987654321'], ['(11) 98765-4321']])('THY-60: WhatsApp com %s leva o 55 uma vez só', async (telefone) => {
    const grade = gradeBase()
    grade.profissionais[0].agendamentos[2] = ag('b3', 'Débora Souza', '13:30', '14:15', 'agendado', 'Corte', telefone)
    instalarRede({ [HOJE]: { status: 200, body: hojeBase() }, [GRADE]: { status: 200, body: grade } })
    renderizar(<GestoraAgenda me={meDe()} />)
    fireEvent.click(await screen.findByRole('button', { name: /Débora Souza, 13:30/ }))
    const folha = await screen.findByRole('dialog')
    expect(within(folha).getByRole('link', { name: 'WhatsApp' })).toHaveProperty('href', 'https://wa.me/5511987654321')
  })

  it('cancelar pede confirmação antes de gravar', async () => {
    const chamadas = instalarRede({
      [HOJE]: { status: 200, body: hojeBase() },
      [GRADE]: { status: 200, body: gradeBase() },
      'PUT /api/agenda/cancelar': { status: 200, body: { ok: true, status: 'cancelado' } },
    })
    renderizar(<GestoraAgenda me={meDe()} />)
    fireEvent.click(await screen.findByRole('button', { name: /Débora Souza, 13:30/ }))
    const folha = await screen.findByRole('dialog')
    fireEvent.click(within(folha).getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByText('Cancelar o atendimento de Débora?')).toBeTruthy()
    expect(chamadas.some((c) => c.metodo === 'PUT')).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar atendimento' }))
    await waitFor(() => expect(chamadas.some((c) => c.metodo === 'PUT' && c.url === '/api/agenda/cancelar')).toBe(true))
  })

  it('atendimento já fechado não oferece Não veio nem Cancelar', async () => {
    instalarRede({ [HOJE]: { status: 200, body: hojeBase() }, [GRADE]: { status: 200, body: gradeBase() } })
    renderizar(<GestoraAgenda me={meDe()} />)
    fireEvent.click(await screen.findByRole('button', { name: /Ana Ribeiro, 09:00/ }))
    const folha = await screen.findByRole('dialog')
    expect(within(folha).queryByRole('button', { name: 'Não veio' })).toBeNull()
    expect(within(folha).queryByRole('button', { name: 'Cancelar' })).toBeNull()
  })

  it('erro de leitura não vira agenda vazia e oferece tentar de novo', async () => {
    let falha = true
    instalarRede({ [HOJE]: { status: 200, body: hojeBase() }, [GRADE]: () => (falha ? { status: 500 } : { status: 200, body: gradeBase() }) })
    renderizar(<GestoraAgenda me={meDe()} />)
    const alerta = await screen.findByRole('alert')
    expect(alerta.textContent).toContain('Não foi possível carregar a agenda')
    expect(screen.queryByText('Nenhuma profissional cadastrada.')).toBeNull()
    falha = false
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Carla Mendes')).toBeTruthy()
  })

  it('decodifica a grade atual do servidor sem carregar o preço', () => {
    const grade = decodificarGrade(gradeBase())
    expect(grade.profissionais[0].agendamentos[0]).not.toHaveProperty('preco')
  })
})
