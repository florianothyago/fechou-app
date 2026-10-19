/**
 * TDD — Testes de reagendamento de agenda
 * Cobre a duracao total do agendamento: servico + adicionais.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PUT as ReagendarPut } from '@/app/api/agenda/reagendar/route'

const mockAgendamentoFindFirst = vi.fn()
const mockAgendamentoFindMany = vi.fn()
const mockAgendamentoUpdateMany = vi.fn()

vi.mock('@/lib/db', () => ({
  db: {
    agendamento: {
      findFirst: (...args: unknown[]) => mockAgendamentoFindFirst(...args),
      findMany: (...args: unknown[]) => mockAgendamentoFindMany(...args),
      updateMany: (...args: unknown[]) => mockAgendamentoUpdateMany(...args),
    },
  },
}))

const servico30 = { duracaoMinutos: 30 }
const adicional30 = { adicional: { duracaoMinutos: 30 } }
const adicional45 = { adicional: { duracaoMinutos: 45 } }

function makeRequest(body: Record<string, unknown>) {
  return new Request('http://localhost:3000/api/agenda/reagendar', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'x-salon-id': 'salon-a',
      'x-user-id': 'user-gestor-1',
      'x-user-role': 'gestor',
    },
    body: JSON.stringify(body),
  })
}

function agendamentoAtual(overrides: Record<string, unknown> = {}) {
  return {
    id: 'ag-atual',
    salonId: 'salon-a',
    profissionalId: 'prof-1',
    dataHora: new Date(Date.UTC(2026, 6, 10, 8, 0, 0)),
    status: 'agendado',
    servico: servico30,
    adicionais: [],
    ...overrides,
  }
}

function agendamentoExistente(overrides: Record<string, unknown> = {}) {
  return {
    id: 'ag-existente',
    salonId: 'salon-a',
    profissionalId: 'prof-1',
    dataHora: new Date(Date.UTC(2026, 6, 10, 9, 45, 0)),
    status: 'agendado',
    servico: servico30,
    adicionais: [],
    ...overrides,
  }
}

describe('PUT /api/agenda/reagendar', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockAgendamentoFindFirst.mockResolvedValue(agendamentoAtual())
    mockAgendamentoFindMany.mockResolvedValue([])
    mockAgendamentoUpdateMany.mockResolvedValue({ count: 1 })
  })

  it('bloqueia conflito quando adicionais do agendamento movido estendem a duracao total', async () => {
    mockAgendamentoFindFirst.mockResolvedValue(agendamentoAtual({
      adicionais: [adicional30],
    }))
    mockAgendamentoFindMany.mockResolvedValue([
      agendamentoExistente({
        dataHora: new Date(Date.UTC(2026, 6, 10, 9, 45, 0)),
      }),
    ])

    const res = await ReagendarPut(makeRequest({
      agendamentoId: 'ag-atual',
      novaData: '2026-07-10',
      novaHora: '09:00',
    }))

    expect(res.status).toBe(409)
    expect((await res.json()).erro).toContain('Conflito de horario')
    expect(mockAgendamentoUpdateMany).not.toHaveBeenCalled()
  })

  it('bloqueia conflito quando adicionais do agendamento existente estendem a faixa ocupada', async () => {
    mockAgendamentoFindMany.mockResolvedValue([
      agendamentoExistente({
        dataHora: new Date(Date.UTC(2026, 6, 10, 9, 30, 0)),
        adicionais: [adicional45],
      }),
    ])

    const res = await ReagendarPut(makeRequest({
      agendamentoId: 'ag-atual',
      novaData: '2026-07-10',
      novaHora: '10:00',
    }))

    expect(res.status).toBe(409)
    expect((await res.json()).erro).toContain('09:30')
    expect(mockAgendamentoUpdateMany).not.toHaveBeenCalled()
  })

  it('permite reagendar quando a duracao total termina exatamente no inicio de outro agendamento', async () => {
    mockAgendamentoFindFirst.mockResolvedValue(agendamentoAtual({
      adicionais: [adicional30],
    }))
    mockAgendamentoFindMany.mockResolvedValue([
      agendamentoExistente({
        dataHora: new Date(Date.UTC(2026, 6, 10, 10, 0, 0)),
      }),
    ])

    const res = await ReagendarPut(makeRequest({
      agendamentoId: 'ag-atual',
      novaData: '2026-07-10',
      novaHora: '09:00',
      observacoes: 'Cliente pediu novo horario',
    }))

    expect(res.status).toBe(200)
    expect(mockAgendamentoUpdateMany).toHaveBeenCalledWith({
      where: { id: 'ag-atual', salonId: 'salon-a', status: 'agendado' },
      data: {
        dataHora: new Date(Date.UTC(2026, 6, 10, 9, 0, 0)),
        observacoes: 'Cliente pediu novo horario',
      },
    })
  })

  it('bloqueia reagendamento quando o status nao e agendado', async () => {
    mockAgendamentoFindFirst.mockResolvedValue(agendamentoAtual({
      status: 'cancelado',
    }))

    const res = await ReagendarPut(makeRequest({
      agendamentoId: 'ag-atual',
      novaData: '2026-07-10',
      novaHora: '09:00',
    }))

    expect(res.status).toBe(400)
    expect((await res.json()).erro).toContain("status 'agendado'")
    expect(mockAgendamentoFindMany).not.toHaveBeenCalled()
    expect(mockAgendamentoUpdateMany).not.toHaveBeenCalled()
  })
})
