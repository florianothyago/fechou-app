/**
 * TDD — Testes da API de Registro (POST /api/auth/register)
 *
 * Mock do Prisma + auth para testar validacoes e fluxo feliz.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { POST } from '@/app/api/auth/register/route'

const mockEmailExiste = vi.fn()
const mockSlugExiste = vi.fn()
const mockTransaction = vi.fn()
const mockCreateSalon = vi.fn()

vi.mock('@/lib/db', () => ({
  db: {
    usuario: { findUnique: (...a: unknown[]) => mockEmailExiste(...a) },
    salon: { findUnique: (...a: unknown[]) => mockSlugExiste(...a) },
    $transaction: (fn: (tx: unknown) => Promise<unknown>) => mockTransaction(fn),
  },
}))

vi.mock('@/lib/auth', () => {
  return {
    SESSION_COOKIE: 'fechou-session',
    hashPassword: () => Promise.resolve('hashed-senha'),
    signToken: () => Promise.resolve('jwt-token-fake'),
    verifyPassword: vi.fn(),
    getSalonId: vi.fn(),
    getUserId: vi.fn(),
    getProfissionalId: vi.fn(),
  }
})

function makeRequest(body: Record<string, unknown>) {
  return new Request('http://localhost:3000/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

const VALID_BODY = {
  nome: 'Maria',
  email: 'maria@salao.com',
  senha: 'senha123',
  nomeSalao: 'Salao da Maria',
  slug: 'salao-maria',
}

describe('POST /api/auth/register', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockEmailExiste.mockResolvedValue(null)
    mockSlugExiste.mockResolvedValue(null)
    mockTransaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        salon: { findUnique:(...a:unknown[])=>mockSlugExiste(...a), create: mockCreateSalon },
        usuario: { findUnique:(...a:unknown[])=>mockEmailExiste(...a), create: async ({ data }: { data: Record<string, unknown> }) => ({ id: 'user-new', ...data }) },
      }
      return fn(tx)
    })
    mockCreateSalon.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({ id: 'salon-new', ...data }))
  })

  // ── Validacoes de campos obrigatorios ──

  it('400 se faltar nome', async () => {
    const { nome, ...rest } = VALID_BODY
    const res = await POST(makeRequest(rest))
    expect(res.status).toBe(400)
    expect((await res.json()).erro).toContain('obrigatorios')
  })

  it('400 se faltar email', async () => {
    const { email, ...rest } = VALID_BODY
    const res = await POST(makeRequest(rest))
    expect(res.status).toBe(400)
  })

  it('400 se faltar senha', async () => {
    const { senha, ...rest } = VALID_BODY
    const res = await POST(makeRequest(rest))
    expect(res.status).toBe(400)
  })

  it('400 se faltar nomeSalao', async () => {
    const { nomeSalao, ...rest } = VALID_BODY
    const res = await POST(makeRequest(rest))
    expect(res.status).toBe(400)
  })

  it('400 se faltar slug', async () => {
    const { slug, ...rest } = VALID_BODY
    const res = await POST(makeRequest(rest))
    expect(res.status).toBe(400)
  })

  // ── Validacao de senha ──

  it('400 se senha menor que 6 caracteres', async () => {
    const res = await POST(makeRequest({ ...VALID_BODY, senha: '12345' }))
    expect(res.status).toBe(400)
    expect((await res.json()).erro).toContain('6 caracteres')
  })

  it('senha com exatamente 6 caracteres e valida', async () => {
    const res = await POST(makeRequest({ ...VALID_BODY, senha: '123456' }))
    // Pode ser 200 ou 500 (depende do transaction mock) mas nao 400 de senha
    expect(res.status).not.toBe(400)
  })

  // ── Validacao de slug ──

  it('400 se slug contem maiusculas', async () => {
    const res = await POST(makeRequest({ ...VALID_BODY, slug: 'Salao-Maria' }))
    expect(res.status).toBe(400)
    expect((await res.json()).erro).toContain('invalido')
  })

  it('400 se slug contem espacos', async () => {
    const res = await POST(makeRequest({ ...VALID_BODY, slug: 'salao maria' }))
    expect(res.status).toBe(400)
  })

  it('slug com hifens e numeros e valido', async () => {
    const res = await POST(makeRequest({ ...VALID_BODY, slug: 'salao-123-beleza' }))
    expect(res.status).not.toBe(400)
  })

  // ── Unicidade ──

  it('409 se email ja cadastrado', async () => {
    mockEmailExiste.mockResolvedValue({ id: 'x' })
    const res = await POST(makeRequest(VALID_BODY))
    expect(res.status).toBe(409)
    expect((await res.json()).erro).toContain('Email ja cadastrado')
  })

  it('409 se slug ja em uso', async () => {
    mockSlugExiste.mockResolvedValue({ id: 'x' })
    const res = await POST(makeRequest(VALID_BODY))
    expect(res.status).toBe(409)
    expect((await res.json()).erro).toContain('em uso')
  })

  // ── Fluxo feliz ──

  it('200 — registra com sucesso, retorna nome + slug, seta cookie', async () => {
    const res = await POST(makeRequest(VALID_BODY))
    expect(res.status).toBe(200)

    const data = await res.json()
    expect(data.ok).toBe(true)
    expect(data.nome).toBe('Maria')
    expect(data.slug).toBe('salao-maria')
    expect(mockCreateSalon).toHaveBeenCalledWith({data:{nome:'Salao da Maria',slug:'salao-maria',timeZone:'America/Sao_Paulo'}})

    // Cookie setado
    const cookies = res.headers.getSetCookie?.() || []
    expect(cookies.some((c: string) => c.includes('fechou-session'))).toBe(true)
  })
})
