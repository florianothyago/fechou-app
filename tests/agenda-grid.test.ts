/**
 * TDD — Testes da API GET /api/agenda-grid
 * Garante isolamento multi-tenant por salonId.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { GET } from '@/app/api/agenda-grid/route'

const mockUsuarioFindUnique = vi.fn()
const mockSalonFindUnique = vi.fn()
const mockProfissionalFindMany = vi.fn()
const mockAgendamentoFindMany = vi.fn()

vi.mock('@/lib/db', () => ({
  db: {
    usuario: { findUnique: (...args: unknown[]) => mockUsuarioFindUnique(...args) },
    salon: {
      findUnique: (...args: unknown[]) => mockSalonFindUnique(...args),
    },
    profissional: {
      findMany: (...args: unknown[]) => mockProfissionalFindMany(...args),
    },
    agendamento: {
      findMany: (...args: unknown[]) => mockAgendamentoFindMany(...args),
    },
  },
}))

type QueryArgs = {
  where?: {
    id?: string
    salonId?: string
    ativo?: boolean
  }
}

const profissionais = [
  { id: 'prof-a', salonId: 'salon-a', nome: 'Ana A', tipoVinculo: 'comissionada', ativo: true },
  { id: 'prof-b', salonId: 'salon-b', nome: 'Bia B', tipoVinculo: 'comissionada', ativo: true },
]

function makeAgendamento(overrides: Record<string, unknown> = {}) {
  return {
    id: 'ag-a',
    salonId: 'salon-a',
    profissionalId: 'prof-a',
    dataHora: new Date(Date.UTC(2026, 6, 10, 9, 0, 0)),
    status: 'agendado',
    cliente: { nome: 'Cliente A' },
    servico: { nome: 'Corte A', precoBase: 80, duracaoMinutos: 60 },
    adicionais: [],
    ...overrides,
  }
}

function makeRequest(headers: Record<string, string> = {}) {
  const authHeaders: Record<string, string> = headers['x-salon-id']
    ? { 'x-user-id': 'user-gestor-1', 'x-user-role': 'gestor', ...headers }
    : headers
  return new Request('http://localhost:3000/api/agenda-grid?data=2026-07-10', {
    headers: authHeaders,
  })
}

describe('GET /api/agenda-grid', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUsuarioFindUnique.mockImplementation((args: QueryArgs) => ({id:args.where?.id,salonId:args.where?.salonId,papel:'gestor',profissionalId:null,profissional:null}))

    mockSalonFindUnique.mockImplementation((args: QueryArgs) => {
      const salonId = args.where?.id
      if (salonId === 'salon-a') return { id: 'salon-a', nome: 'Salao A' }
      if (salonId === 'salon-b') return { id: 'salon-b', nome: 'Salao B' }
      return null
    })

    mockProfissionalFindMany.mockImplementation((args: QueryArgs) => {
      return profissionais.filter((prof) => {
        const matchesSalon = args.where?.salonId ? prof.salonId === args.where.salonId : true
        const matchesAtivo = args.where?.ativo === undefined ? true : prof.ativo === args.where.ativo
        return matchesSalon && matchesAtivo
      })
    })

    mockAgendamentoFindMany.mockImplementation((args: QueryArgs) => {
      return [
        makeAgendamento(),
        makeAgendamento({
          id: 'ag-b',
          salonId: 'salon-b',
          profissionalId: 'prof-a',
          cliente: { nome: 'Cliente B' },
          servico: { nome: 'Corte B', precoBase: 120, duracaoMinutos: 60 },
        }),
      ].filter((agendamento) => {
        return args.where?.salonId ? agendamento.salonId === args.where.salonId : true
      })
    })
  })

  it.each(['', 'abc', '2026-13-45', '2026-02-29', '2026-1-01'])('rejeita data inválida %s', async data => {
    const request = new Request(`http://localhost/api/agenda-grid?data=${data}`, { headers: { 'x-salon-id': 'salon-a', 'x-user-id': 'user-gestor-1', 'x-user-role': 'gestor' } })
    expect((await GET(request)).status).toBe(400)
  })

  it('401 se a requisicao nao tem salonId', async () => {
    const res = await GET(makeRequest())

    expect(res.status).toBe(401)
    expect(await res.json()).toMatchObject({ code: 'UNAUTHORIZED' })
    expect(mockSalonFindUnique).not.toHaveBeenCalled()
    expect(mockProfissionalFindMany).not.toHaveBeenCalled()
    expect(mockAgendamentoFindMany).not.toHaveBeenCalled()
  })

  it('recusa sessão cujo papel foi alterado no banco', async () => {
    const res = await GET(makeRequest({'x-salon-id':'salon-a','x-user-role':'recepcionista'}))
    expect(res.status).toBe(403)
    expect(mockAgendamentoFindMany).not.toHaveBeenCalled()
  })

  it('salao A nao recebe profissionais do salao B', async () => {
    const res = await GET(makeRequest({ 'x-salon-id': 'salon-a' }))

    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.profissionais.map((prof: { profissionalId: string }) => prof.profissionalId)).toEqual(['prof-a'])
    expect(mockProfissionalFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ salonId: 'salon-a', ativo: true }),
    }))
  })

  it('salao A nao recebe agendamentos do salao B', async () => {
    const res = await GET(makeRequest({ 'x-salon-id': 'salon-a' }))

    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.profissionais[0].agendamentos.map((agendamento: { id: string }) => agendamento.id)).toEqual(['ag-a'])
    expect(mockAgendamentoFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ salonId: 'salon-a' }),
    }))
  })
})
