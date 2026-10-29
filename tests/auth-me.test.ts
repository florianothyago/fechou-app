/**
 * TDD — Testes da API /auth/me (GET)
 *
 * Verifica identificacao de gestor vs profissional.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { GET } from '@/app/api/auth/me/route'

const mockUsuarioFindUnique = vi.fn()
const mockSalonFindUnique = vi.fn()

vi.mock('@/lib/db', () => ({
  db: {
    usuario: { findUnique: (...a: unknown[]) => mockUsuarioFindUnique(...a) },
    salon: { findUnique: (...a: unknown[]) => mockSalonFindUnique(...a) },
  },
}))

function makeRequest(headers: Record<string, string> = {}) {
  return new Request('http://localhost:3000/api/auth/me', { headers })
}

describe('GET /api/auth/me', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockSalonFindUnique.mockResolvedValue({ nome: 'Salao Teste', slug: 'salao-teste' })
  })

  it('401 se nao tiver x-user-id', async () => {
    const res = await GET(makeRequest({ 'x-salon-id': 's1' }))
    expect(res.status).toBe(401)
  })

  it('401 se nao tiver x-salon-id', async () => {
    const res = await GET(makeRequest({ 'x-user-id': 'u1' }))
    expect(res.status).toBe(401)
  })

  it('404 se usuario nao encontrado', async () => {
    mockUsuarioFindUnique.mockResolvedValue(null)
    const res = await GET(makeRequest({
      'x-user-id': 'nao-existe',
      'x-salon-id': 'salon-1',
      'x-user-role': 'gestor',
    }))
    expect(res.status).toBe(404)
  })

  it('200 — gestor: papel=gestor, profissionalId=null, profissional=null', async () => {
    mockUsuarioFindUnique.mockResolvedValue({
      id: 'user-g',
      papel: 'gestor',
      salonId: 'salon-1',
      nome: 'Maria',
      email: 'maria@salao.com',
      profissionalId: null,
      profissional: null,
    })

    const res = await GET(makeRequest({
      'x-user-id': 'user-g',
      'x-salon-id': 'salon-1',
      'x-user-role': 'gestor',
    }))

    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.salonId).toBe('salon-1')
    expect(data.papel).toBe('gestor')
    expect(data.profissionalId).toBeNull()
    expect(data.profissional).toBeNull()
    expect(data.nome).toBe('Maria')
    expect(data.salao.nome).toBe('Salao Teste')
  })

  it('200 — profissional: papel=profissional, profissionalId preenchido', async () => {
    mockUsuarioFindUnique.mockResolvedValue({
      id: 'user-p',
      papel: 'profissional',
      salonId: 'salon-1',
      nome: 'Joana',
      email: 'joana@salao.com',
      profissionalId: 'prof-1',
      profissional: {
        id: 'prof-1',
        salonId: 'salon-1',
        nome: 'Joana',
        tipoVinculo: 'comissionada',
        geraFinanceiro: true,
        aluguelMensal: 0,
        ativo: true,
      },
    })

    const res = await GET(makeRequest({
      'x-user-id': 'user-p',
      'x-salon-id': 'salon-1',
      'x-user-role': 'profissional',
      'x-profissional-id': 'prof-1',
    }))

    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.salonId).toBe('salon-1')
    expect(data.papel).toBe('profissional')
    expect(data.profissionalId).toBe('prof-1')
    expect(data.profissional).not.toBeNull()
    expect(data.profissional.tipoVinculo).toBe('comissionada')
    expect(data.profissional).not.toHaveProperty('aluguelMensal')
  })
})
