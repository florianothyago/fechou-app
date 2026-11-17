/**
 * TDD — Testes das APIs do Profissional
 * - GET /api/profissional/me
 * - GET /api/profissional/agenda
 * - GET /api/profissional/servicos
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { GET as ProfMeGet } from '@/app/api/profissional/me/route'
import { GET as ProfAgendaGet } from '@/app/api/profissional/agenda/route'
import { GET as ProfServicosGet } from '@/app/api/profissional/servicos/route'

// ─── Mocks para /profissional/me ───────────────────────────

const mockProfFindUnique = vi.fn()
const mockProfFindFirst = vi.fn()
const mockAgendamentoCount = vi.fn()
const mockSaldoFindUnique = vi.fn()
const mockSalonFindUnique = vi.fn()
const mockAgendamentoFindMany = vi.fn()
const mockServicoFindMany = vi.fn()
const mockAgendamentoGroupBy = vi.fn()
const mockServicoCount = vi.fn()
const mockHabilitacaoFindMany = vi.fn()
const mockUsuarioFindUnique = vi.fn(async ({ where }: { where: { id: string; salonId: string } }) => ({
  id: where.id, salonId: where.salonId, papel: where.id === 'user-prof-1' ? 'profissional' : 'gestor', profissionalId: where.id === 'user-prof-1' ? 'prof-1' : null,
  profissional: where.id === 'user-prof-1' ? { salonId: where.salonId, ativo: true } : null,
}))

vi.mock('@/lib/db', () => ({
  db: {
    usuario: { findUnique: (...a: unknown[]) => mockUsuarioFindUnique(...a as [{ where: { id: string; salonId: string } }]) },
    profissional: {
      findUnique: (...a: unknown[]) => mockProfFindUnique(...a),
      findFirst: (...a: unknown[]) => mockProfFindFirst(...a),
    },
    agendamento: {
      count: (...a: unknown[]) => mockAgendamentoCount(...a),
      findMany: (...a: unknown[]) => mockAgendamentoFindMany(...a),
      groupBy: (...a: unknown[]) => mockAgendamentoGroupBy(...a),
    },
    saldoProfissional: { findUnique: (...a: unknown[]) => mockSaldoFindUnique(...a) },
    salon: { findUnique: (...a: unknown[]) => mockSalonFindUnique(...a) },
    profissionalServico: { findMany: (...a: unknown[]) => mockHabilitacaoFindMany(...a) },
    servico: {
      findMany: (...a: unknown[]) => mockServicoFindMany(...a),
      count: (...a: unknown[]) => mockServicoCount(...a),
    },
  },
}))

function makeRequest(headers: Record<string, string>, url = 'http://localhost:3000/api/profissional/me') {
  const isProf = Boolean(headers['x-profissional-id'])
  const authHeaders: Record<string, string> = headers['x-salon-id']
    ? {
        'x-user-id': isProf ? 'user-prof-1' : 'user-gestor-1',
        'x-user-role': isProf ? 'profissional' : 'gestor',
        ...headers,
      }
    : headers
  return new Request(url, { headers: authHeaders })
}

// ============================================================
// GET /api/profissional/me
// ============================================================

describe('GET /api/profissional/me', () => {
  beforeEach(() => vi.clearAllMocks())

  it('403 se nao tem x-profissional-id (gestor tentando acessar)', async () => {
    const res = await ProfMeGet(makeRequest({ 'x-salon-id': 's1' }))
    expect(res.status).toBe(403)
    expect((await res.json()).erro).toContain('profissionais')
  })

  it('404 se profissional nao encontrado', async () => {
    mockProfFindFirst.mockResolvedValue(null)
    mockUsuarioFindUnique.mockResolvedValueOnce({ id: 'user-prof-1', salonId: 's1', papel: 'profissional', profissionalId: 'p1', profissional: { salonId: 's1', ativo: true } })
    const res = await ProfMeGet(makeRequest({
      'x-profissional-id': 'p1',
      'x-salon-id': 's1',
    }))
    expect(res.status).toBe(404)
  })

  it('nega chave de outra profissional mesmo com identificador forjado', async () => {
    const res=await ProfMeGet(makeRequest({'x-profissional-id':'outra','x-salon-id':'salon-1'}))
    expect(res.status).toBe(403)
    expect(mockProfFindFirst).not.toHaveBeenCalled()
  })

  it('200 — retorna dados do profissional + resumo + salao', async () => {
    mockProfFindFirst.mockResolvedValue({
      id: 'prof-1', nome: 'Joana', tipoVinculo: 'comissionada', chavePix: 'joana@example.com',
      geraFinanceiro: true, aluguelMensal: 0, ativo: true,
    })
    mockAgendamentoCount
      .mockResolvedValueOnce(3)   // agendamentos hoje
      .mockResolvedValueOnce(15)  // total atendidos
    mockSaldoFindUnique.mockResolvedValue({ saldoAPagar: 250.50 })
    mockSalonFindUnique.mockResolvedValue({
      nome: 'Salao da Maria', slug: 'salao-maria', horaAbertura: 480, horaFechamento: 1200,
    })
    mockHabilitacaoFindMany.mockResolvedValue([
      { servico: { id: 's2', nome: 'Pintura', precoBase: 150, duracaoMinutos: 120 } },
      { servico: { id: 's1', nome: 'Corte', precoBase: 80, duracaoMinutos: 60 } },
    ])

    const res = await ProfMeGet(makeRequest({
      'x-profissional-id': 'prof-1',
      'x-salon-id': 'salon-1',
    }))

    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.profissional.nome).toBe('Joana')
    expect(data.profissional.tipoVinculo).toBe('comissionada')
    expect(data.profissional.chavePix).toBe('joana@example.com')
    expect(mockProfFindFirst).toHaveBeenCalledWith(expect.objectContaining({where:{id:'prof-1',salonId:'salon-1',ativo:true},select:expect.objectContaining({chavePix:true})}))
    expect(data.resumo.agendamentosHoje).toBe(3)
    expect(data.resumo.totalAtendidos).toBe(15)
    expect(data.resumo.saldoAPagar).toBe(250.50)
    expect(data.resumo.servicosVinculados.map((x: { nome: string }) => x.nome)).toEqual(['Corte', 'Pintura'])
    expect(mockHabilitacaoFindMany).toHaveBeenCalledWith(expect.objectContaining({ where: { salonId: 'salon-1', profissionalId: 'prof-1', servico: { salonId: 'salon-1', ativo: true } } }))
    expect(data.salao.nome).toBe('Salao da Maria')
  })
})

// ============================================================
// GET /api/profissional/agenda
// ============================================================

describe('GET /api/profissional/agenda', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockProfFindFirst.mockResolvedValue({ id: 'prof-1' })
    mockSalonFindUnique.mockResolvedValue({ id: 'salon-1' })
  })

  it('403 se nao tem x-profissional-id', async () => {
    const res = await ProfAgendaGet(makeRequest(
      { 'x-salon-id': 's1' },
      'http://localhost:3000/api/profissional/agenda',
    ))
    expect(res.status).toBe(403)
  })

  it('200 — retorna lista de agendamentos do dia', async () => {
    mockAgendamentoFindMany.mockResolvedValue([
      {
        id: 'ag-1',
        dataHora: new Date('2025-01-15T09:00:00'),
        cliente: { nome: 'Ana', telefone: '11999999999' },
        servico: { nome: 'Corte', precoBase: 80, id: 's1' },
        servicoId: 's1',
        adicionais: [{ adicional: { id: 'a1', nome: 'Hidratacao', preco: 20 } }],
        status: 'no_show',
      },
    ])

    const res = await ProfAgendaGet(makeRequest(
      { 'x-profissional-id': 'prof-1', 'x-salon-id': 'salon-1' },
      'http://localhost:3000/api/profissional/agenda?data=2025-01-15',
    ))

    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.agendamentos).toHaveLength(1)
    expect(data.agendamentos[0].cliente).toBe('Ana')
    expect(data.agendamentos[0].servico).toBe('Corte')
    expect(data.agendamentos[0].preco).toBe(100)
    expect(data.agendamentos[0].status).toBe('nao_compareceu')
  })

  it('200 — sem data, usa hoje', async () => {
    mockAgendamentoFindMany.mockResolvedValue([])

    const res = await ProfAgendaGet(makeRequest(
      { 'x-profissional-id': 'prof-1', 'x-salon-id': 'salon-1' },
      'http://localhost:3000/api/profissional/agenda',
    ))

    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.agendamentos).toHaveLength(0)
  })

  it('200 — dia sem agendamentos retorna array vazio', async () => {
    mockAgendamentoFindMany.mockResolvedValue([])

    const res = await ProfAgendaGet(makeRequest(
      { 'x-profissional-id': 'prof-1', 'x-salon-id': 'salon-1' },
      'http://localhost:3000/api/profissional/agenda?data=2025-01-15',
    ))

    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.agendamentos).toHaveLength(0)
  })

  it('consulta intervalo real com fim inclusivo', async () => {
    mockAgendamentoFindMany.mockResolvedValue([])
    const res = await ProfAgendaGet(makeRequest(
      { 'x-profissional-id': 'prof-1', 'x-salon-id': 'salon-1' },
      'http://localhost:3000/api/profissional/agenda?inicio=2025-01-01&fim=2025-01-31',
    ))
    expect(res.status).toBe(200)
    expect(mockAgendamentoFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        dataHora: { gte: new Date('2025-01-01T00:00:00.000Z'), lt: new Date('2025-02-01T00:00:00.000Z') },
      }),
    }))
  })

  it.each([
    ['inicio sem fim', 'inicio=2025-01-01'],
    ['data civil invalida', 'inicio=2025-02-30&fim=2025-03-01'],
    ['ordem invertida', 'inicio=2025-02-01&fim=2025-01-01'],
    ['intervalo excessivo', 'inicio=2024-01-01&fim=2025-01-01'],
  ])('400 para %s', async (_label, query) => {
    const res = await ProfAgendaGet(makeRequest(
      { 'x-profissional-id': 'prof-1', 'x-salon-id': 'salon-1' },
      `http://localhost:3000/api/profissional/agenda?${query}`,
    ))
    expect(res.status).toBe(400)
  })
})

// ============================================================
// GET /api/profissional/servicos
// ============================================================

describe('GET /api/profissional/servicos', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockProfFindFirst.mockResolvedValue({ id: 'prof-1' })
    mockSalonFindUnique.mockResolvedValue({ id: 'salon-1' })
  })

  it('403 se nao tem x-profissional-id', async () => {
    const res = await ProfServicosGet(makeRequest(
      { 'x-salon-id': 's1' },
      'http://localhost:3000/api/profissional/servicos',
    ))
    expect(res.status).toBe(403)
  })

  it('200 — BR-PRO-004: lista habilitados ativos, com execuções finalizadas e ordem por nome', async () => {
    mockHabilitacaoFindMany.mockResolvedValue([
      { servico: { id: 's2', nome: 'Pintura', precoBase: 150, duracaoMinutos: 120 } },
      { servico: { id: 's1', nome: 'Corte', precoBase: 80, duracaoMinutos: 60 } },
    ])
    mockAgendamentoGroupBy.mockResolvedValue([{ servicoId: 's1', _count: { id: 10 } }])
    mockServicoCount.mockResolvedValue(5)

    const res = await ProfServicosGet(makeRequest(
      { 'x-profissional-id': 'prof-1', 'x-salon-id': 'salon-1' },
      'http://localhost:3000/api/profissional/servicos',
    ))

    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.servicos).toEqual([
      { id: 's1', nome: 'Corte', precoBase: 80, duracaoMinutos: 60, totalExecucoes: 10 },
      { id: 's2', nome: 'Pintura', precoBase: 150, duracaoMinutos: 120, totalExecucoes: 0 },
    ])
    expect(data.totalServicosSalao).toBe(5)
    expect(mockHabilitacaoFindMany).toHaveBeenCalledWith(expect.objectContaining({ where: { salonId: 'salon-1', profissionalId: 'prof-1', servico: { salonId: 'salon-1', ativo: true } } }))
    expect(mockAgendamentoGroupBy).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ status: 'finalizado', servicoId: { in: ['s2', 's1'] } }) }))
  })

  it('200 — sem habilitação: lista vazia sem consultar execuções', async () => {
    mockHabilitacaoFindMany.mockResolvedValue([])
    mockServicoCount.mockResolvedValue(10)

    const res = await ProfServicosGet(makeRequest(
      { 'x-profissional-id': 'prof-1', 'x-salon-id': 'salon-1' },
      'http://localhost:3000/api/profissional/servicos',
    ))

    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.servicos).toHaveLength(0)
    expect(data.totalServicosSalao).toBe(10)
    expect(mockAgendamentoGroupBy).not.toHaveBeenCalled()
  })
})
