/**
 * TDD — Testes da API /api/profissionais/criar-acesso (POST)
 *
 * Apenas gestores podem criar acesso para profissionais.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { POST } from '@/app/api/profissionais/criar-acesso/route'

const mockUsuarioFindUnique = vi.fn()
const mockUsuarioFindFirst = vi.fn()
const mockProfUpdate = vi.fn().mockResolvedValue({})
const mockProfFindUnique = vi.fn()
const mockUsuarioCreate = vi.fn()

vi.mock('@/shared/serializable-retry/with-serializable-tx', () => ({withSerializableTx:(client:any,fn:(tx:any)=>unknown)=>fn(client)}))

vi.mock('@/lib/db', () => ({
  db: {
    usuario: {
      findUnique: (...a: unknown[]) => mockUsuarioFindUnique(...a),
      findFirst: (...a: unknown[]) => mockUsuarioFindFirst(...a),
      create: (...a: unknown[]) => mockUsuarioCreate(...a),
    },
    profissional: { update: (...a: unknown[]) => mockProfUpdate(...a), findUnique: (...a: unknown[]) => mockProfFindUnique(...a), findFirst: (...a:unknown[])=>mockProfFindUnique(...a) },
  },
}))

vi.mock('@/lib/auth', () => {
  return {
    SESSION_COOKIE: 'fechou-session',
    hashPassword: () => Promise.resolve('hashed-pass'),
    signToken: vi.fn().mockResolvedValue('jwt-token-fake'),
    signInviteToken: vi.fn().mockResolvedValue('jwt-invite-token-fake'),
    verifyPassword: vi.fn(),
    getSalonId: (req: Request) => req.headers.get('x-salon-id') || '',
    getUserId: (req: Request) => req.headers.get('x-user-id') || '',
    getProfissionalId: (req: Request) => req.headers.get('x-profissional-id') || '',
  }
})

function makeRequest(body: Record<string, unknown>, headers: Record<string, string> = {}) {
  return new Request('http://localhost:3000/api/profissionais/criar-acesso', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })
}

const GESTOR_HEADERS = { 'x-user-id': 'user-g', 'x-salon-id': 'salon-1', 'x-user-role': 'gestor' }
const PROF_HEADERS = { 'x-user-id': 'user-p', 'x-salon-id': 'salon-1', 'x-user-role': 'profissional', 'x-profissional-id': 'prof-1' }

describe('POST /api/profissionais/criar-acesso', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // Por padrao, chamador e gestor (profissionalId = null)
    mockUsuarioFindUnique.mockImplementation(async (args: any) => {
      if (args?.where?.id === 'user-g') return { profissionalId: null }
      if (args?.where?.id === 'user-p') return { profissionalId: 'prof-1' }
      return null
    })
  })

  // ── Autorizacao ──

  it('401 se nao autenticado', async () => {
    const res = await POST(makeRequest({ profissionalId: 'p', email: 'e@e.com', senha: '123456' }))
    expect(res.status).toBe(401)
  })

  it('403 se chamador e profissional (nao gestor)', async () => {
    const res = await POST(makeRequest(
      { profissionalId: 'p', email: 'e@e.com', senha: '123456' },
      PROF_HEADERS,
    ))
    expect(res.status).toBe(403)
    expect((await res.json()).code).toBe('FORBIDDEN')
  })

  // ── Validacoes ──

  it('400 se faltar profissionalId', async () => {
    const res = await POST(makeRequest({ email: 'e@e.com', senha: '123456' }, GESTOR_HEADERS))
    expect(res.status).toBe(400)
  })

  it('400 se faltar email', async () => {
    const res = await POST(makeRequest({ profissionalId: 'p', senha: '123456' }, GESTOR_HEADERS))
    expect(res.status).toBe(400)
  })

  it('cria convite quando senha nao e fornecida', async () => {
    mockProfFindUnique.mockResolvedValue({ id: 'p', nome: 'Joana', salonId: 'salon-1', ativo: true })
    mockUsuarioFindFirst.mockResolvedValue(null)
    const res = await POST(makeRequest({ profissionalId: 'p', email: 'e@e.com' }, GESTOR_HEADERS))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.ok).toBe(true)
    expect(data.conviteUrl).toBeDefined()
  })

  it('400 se senha menor que 6 caracteres', async () => {
    const res = await POST(makeRequest(
      { profissionalId: 'p', email: 'e@e.com', senha: '12345' },
      GESTOR_HEADERS,
    ))
    expect(res.status).toBe(400)
  })

  // ── Regras de negocio ──

  it('404 se profissional nao encontrado', async () => {
    mockProfFindUnique.mockResolvedValue(null)
    const res = await POST(makeRequest(
      { profissionalId: 'nao-existe', email: 'joana@salao.com', senha: '123456' },
      GESTOR_HEADERS,
    ))
    expect(res.status).toBe(404)
  })

  it('409 se email ja cadastrado', async () => {
    mockProfFindUnique.mockResolvedValue({ id: 'prof-1', nome: 'Joana', salonId: 'salon-1', ativo: true })
    mockUsuarioFindUnique.mockResolvedValue({ id: 'outro-user' }) // email existe
    const res = await POST(makeRequest(
      { profissionalId: 'prof-1', email: 'ja@existe.com', senha: '123456' },
      GESTOR_HEADERS,
    ))
    expect(res.status).toBe(409)
    expect((await res.json()).erro).toContain('Email ja cadastrado')
  })

  it('409 se profissional ja tem acesso', async () => {
    mockProfFindUnique.mockResolvedValue({ id: 'prof-1', nome: 'Joana', salonId: 'salon-1', ativo: true })
    mockUsuarioFindUnique.mockResolvedValue(null) // email livre
    mockUsuarioFindFirst.mockResolvedValue({ id: 'user-existente' }) // ja tem acesso
    const res = await POST(makeRequest(
      { profissionalId: 'prof-1', email: 'joana@salao.com', senha: '123456' },
      GESTOR_HEADERS,
    ))
    expect(res.status).toBe(409)
    expect((await res.json()).erro).toContain('ja tem acesso')
  })

  // ── Fluxo feliz ──

  it('200 — cria acesso com sucesso', async () => {
    mockProfFindUnique.mockResolvedValue({ id: 'prof-1', nome: 'Joana', salonId: 'salon-1', ativo: true })
    mockUsuarioFindUnique.mockResolvedValue(null) // email livre
    mockUsuarioFindFirst.mockResolvedValue(null) // sem acesso
    mockUsuarioCreate.mockResolvedValue({
      id: 'user-novo',
      email: 'joana@salao.com',
      nome: 'Joana',
      profissionalId: 'prof-1',
    })

    const res = await POST(makeRequest(
      { profissionalId: 'prof-1', email: 'joana@salao.com', senha: 'senha123' },
      GESTOR_HEADERS,
    ))

    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.ok).toBe(true)
    expect(data.email).toBe('joana@salao.com')
    expect(data.nome).toBe('Joana')

    // Verifica que create foi chamado com profissionalId
    expect(mockUsuarioCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          profissionalId: 'prof-1',
          salonId: 'salon-1',
        }),
      })
    )
  })
})
