/**
 * TDD — Testes da API de Login (POST /api/auth/login)
 *
 * Mock do Prisma + bcrypt para testar validacoes e fluxo feliz.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { POST } from '@/app/api/auth/login/route'

const mockFindUnique = vi.fn()
const mockVerifyPassword = vi.fn()

vi.mock('@/lib/db', () => ({
  db: {
    usuario: { findUnique: (...a: unknown[]) => mockFindUnique(...a) },
  },
}))

vi.mock('@/lib/auth', () => {
  return {
    SESSION_COOKIE: 'fechou-session',
    signToken: vi.fn().mockResolvedValue('jwt-token-fake'),
    verifyPassword: (...args: any[]) => mockVerifyPassword(...args),
    hashPassword: vi.fn().mockResolvedValue('hashed'),
    getSalonId: vi.fn(),
    getUserId: vi.fn(),
    getProfissionalId: vi.fn(),
  }
})

function makeRequest(body: Record<string, unknown>) {
  return new Request('http://localhost:3000/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

const GESTOR_USER = {
  id: 'user-gestor',
  email: 'gestora@salao.com',
  nome: 'Maria Gestora',
  senha: 'hash-qualquer',
  salonId: 'salon-1',
  papel: 'gestor',
  profissionalId: null,
}

const PROF_USER = {
  id: 'user-prof',
  email: 'joana@salao.com',
  nome: 'Joana Profissional',
  senha: 'hash-qualquer',
  salonId: 'salon-1',
  papel: 'profissional',
  profissionalId: 'prof-1',
  profissional:{id:'prof-1',salonId:'salon-1',ativo:true},
}

describe('POST /api/auth/login', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // ── Validacoes de input ──

  it('400 se faltar email', async () => {
    const res = await POST(makeRequest({ senha: '123456' }))
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.erro).toContain('obrigatorios')
  })

  it('400 se faltar senha', async () => {
    const res = await POST(makeRequest({ email: 'x@x.com' }))
    expect(res.status).toBe(400)
  })

  it('400 se ambos faltarem', async () => {
    const res = await POST(makeRequest({}))
    expect(res.status).toBe(400)
  })

  // ── Credenciais ──

  it('401 se email nao existe', async () => {
    mockFindUnique.mockResolvedValue(null)
    const res = await POST(makeRequest({ email: 'nao@existe.com', senha: '123' }))
    expect(res.status).toBe(401)
    const data = await res.json()
    expect(data.erro).toContain('incorretos')
  })

  it('401 se senha errada', async () => {
    mockFindUnique.mockResolvedValue(GESTOR_USER)
    mockVerifyPassword.mockResolvedValue(false)
    const res = await POST(makeRequest({ email: 'gestora@salao.com', senha: 'errada' }))
    expect(res.status).toBe(401)
  })

  // ── Fluxo feliz: gestor ──

  it('200 — login gestor: papel=gestor, cookie setado', async () => {
    mockFindUnique.mockResolvedValue(GESTOR_USER)
    mockVerifyPassword.mockResolvedValue(true)

    const res = await POST(makeRequest({ email: 'gestora@salao.com', senha: 'senha123' }))
    expect(res.status).toBe(200)

    const data = await res.json()
    expect(data.ok).toBe(true)
    expect(data.nome).toBe('Maria Gestora')
    expect(data.papel).toBe('gestor')

    // Verifica cookie
    const cookies = res.headers.getSetCookie?.() || []
    const sessionCookie = cookies.find((c: string) => c.includes('fechou-session'))
    expect(sessionCookie).toBeTruthy()
    expect(sessionCookie).toContain('HttpOnly')
    expect(sessionCookie).toContain('Max-Age=604800') // 7 dias
  })

  // ── Fluxo feliz: profissional ──

  it('200 — login profissional: papel=profissional', async () => {
    mockFindUnique.mockResolvedValue(PROF_USER)
    mockVerifyPassword.mockResolvedValue(true)

    const res = await POST(makeRequest({ email: 'joana@salao.com', senha: 'senha123' }))
    expect(res.status).toBe(200)

    const data = await res.json()
    expect(data.ok).toBe(true)
    expect(data.nome).toBe('Joana Profissional')
    expect(data.papel).toBe('profissional')
  })

  // ── Indisponibilidade temporária do banco (COR-04 AUT-05) ──

  it('503 se DB lancar erro inesperado', async () => {
    mockFindUnique.mockRejectedValue(new Error('DB crash'))
    const res = await POST(makeRequest({ email: 'x@x.com', senha: 'x' }))
    expect(res.status).toBe(503)
    expect(res.headers.get('retry-after')).toBe('5')
    const data = await res.json()
    expect(data.erro).toContain('temporariamente indisponível')
  })
})