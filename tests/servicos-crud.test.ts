/**
 * TDD — Testes da API CRUD /api/servicos
 *
 * Testa operacoes CRUD com o padrao de headers de autenticacao.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { GET, POST, PUT, DELETE } from '@/app/api/servicos/route'

// ─── Mocks ─────────────────────────────────────────────────

const mockFindMany = vi.fn()
const mockCreate = vi.fn()
const mockUpdate = vi.fn()
const mockFindFirst = vi.fn()
const mockCount = vi.fn()

vi.mock('@/shared/serializable-retry/with-serializable-tx', () => ({withSerializableTx:(client:any,fn:(tx:any)=>unknown)=>fn(client)}))

vi.mock('@/lib/db', () => ({
  db: {
    servico: {
      findMany: (...a: unknown[]) => mockFindMany(...a),
      create: (...a: unknown[]) => mockCreate(...a),
      update: (...a: unknown[]) => mockUpdate(...a),
      findFirst: (...a: unknown[]) => mockFindFirst(...a),
    },
    agendamento: { count: (...a: unknown[]) => mockCount(...a) },
  },
}))

function makeRequest(method: string, body?: Record<string, unknown>, searchParams?: string) {
  const url = searchParams
    ? `http://localhost:3000/api/servicos?${searchParams}`
    : 'http://localhost:3000/api/servicos'
  return new Request(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'x-salon-id': 'salon-1',
      'x-user-id': 'user-gestor-1',
      'x-user-role': 'gestor',
    },
    body: body ? JSON.stringify(body) : undefined,
  })
}

// ─── Tests ─────────────────────────────────────────────────

describe('GET /api/servicos', () => {
  it('retorna lista de servicos', async () => {
    mockFindMany.mockResolvedValue([
      {
        id: 's1', nome: 'Corte', precoBase: 80, duracaoMinutos: 60,
        upsells: [{ adicional: { id: 'a1', nome: 'Hidratacao', preco: 15, duracaoMinutos: 15, modoComissao: 'fixo', valorFixo: 10, ativo: true } }],
        reguas: [],
      },
    ])

    const res = await GET(makeRequest('GET'))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data).toHaveLength(1)
    expect(data[0].nome).toBe('Corte')
  })

  it('filtra upsells inativos', async () => {
    mockFindMany.mockResolvedValue([
      {
        id: 's1', nome: 'Corte', precoBase: 80, duracaoMinutos: 60,
        upsells: [
          { adicional: { id: 'a1', nome: 'Hidratacao', preco: 15, duracaoMinutos: 15, modoComissao: 'fixo', valorFixo: 10, ativo: true } },
          { adicional: { id: 'a2', nome: 'Removed', preco: 5, duracaoMinutos: 10, modoComissao: 'fixo', valorFixo: 3, ativo: false } },
        ],
        reguas: [],
      },
    ])

    const res = await GET(makeRequest('GET'))
    const data = await res.json()
    expect(data[0].upsells).toHaveLength(1)
    expect(data[0].upsells[0].nome).toBe('Hidratacao')
  })
})

describe('POST /api/servicos', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('cria servico com sucesso', async () => {
    mockCreate.mockResolvedValue({
      id: 's1', nome: 'Corte Especial', precoBase: 100, duracaoMinutos: 60, ativo: true,
    })

    const res = await POST(makeRequest('POST', {
      nome: 'Corte Especial', precoBase: 100, duracaoMinutos: 60,
    }))

    expect(res.status).toBe(201)
    const data = await res.json()
    expect(data.nome).toBe('Corte Especial')
    expect(data.precoBase).toBe(100)
  })

  it('400 se faltar nome', async () => {
    const res = await POST(makeRequest('POST', { precoBase: 80, duracaoMinutos: 60 }))
    expect(res.status).toBe(400)
  })

  it('400 se faltar precoBase', async () => {
    const res = await POST(makeRequest('POST', { nome: 'Corte', duracaoMinutos: 60 }))
    expect(res.status).toBe(400)
  })

  it('400 se faltar duracaoMinutos', async () => {
    const res = await POST(makeRequest('POST', { nome: 'Corte', precoBase: 80 }))
    expect(res.status).toBe(400)
  })
})

describe('PUT /api/servicos', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('atualiza nome com sucesso', async () => {
    mockFindFirst.mockResolvedValue({ id: 's1', salonId: 'salon-1' })
    mockUpdate.mockResolvedValue({
      id: 's1', nome: 'Corte Atualizado', precoBase: 90, duracaoMinutos: 60,
    })

    const res = await PUT(makeRequest('PUT', { id: 's1', nome: 'Corte Atualizado' }))
    expect(res.status).toBe(200)
    expect((await res.json()).nome).toBe('Corte Atualizado')
  })

  it('400 se faltar id', async () => {
    const res = await PUT(makeRequest('PUT', { nome: 'Corte' }))
    expect(res.status).toBe(400)
  })

  it('404 se servico nao encontrado', async () => {
    mockFindFirst.mockResolvedValue(null)
    const res = await PUT(makeRequest('PUT', { id: 'nao-existe', nome: 'X' }))
    expect(res.status).toBe(404)
  })
})

describe('DELETE /api/servicos', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('soft delete → ativo=false', async () => {
    mockFindFirst.mockResolvedValue({ id: 's1', salonId: 'salon-1' }) // ownership check
    mockCount.mockResolvedValue(0)
    mockUpdate.mockResolvedValue({})

    const res = await DELETE(makeRequest('DELETE', undefined, 'id=s1'))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.ok).toBe(true)
  })

  it('400 se tem agendamentos pendentes', async () => {
    mockFindFirst.mockResolvedValue({ id: 's1', salonId: 'salon-1' })
    mockCount.mockResolvedValue(3)
    const res = await DELETE(makeRequest('DELETE', undefined, 'id=s1'))
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.erro).toContain('3')
  })

  it('400 se faltar id', async () => {
    const res = await DELETE(makeRequest('DELETE'))
    expect(res.status).toBe(400)
  })

  it('404 se servico nao encontrado', async () => {
    mockFindFirst.mockResolvedValue(null)
    const res = await DELETE(makeRequest('DELETE', undefined, 'id=nao-existe'))
    expect(res.status).toBe(404)
  })
})
