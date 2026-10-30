/**
 * TDD — Testes de integracao da API POST /api/atendimentos/fechar
 *
 * Mock do Prisma para testar o fluxo completo sem banco de dados.
 * A rota usa: db.agendamento.findFirst, db.reguaComissao.findMany, db.$transaction
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { POST } from '@/app/api/atendimentos/fechar/route'

// ─── Helpers ───────────────────────────────────────────────

const SALON_ID = 'salon-1'
const PROF_EXEC_ID = 'prof-exec-1'
const CLIENTE_ID = 'cliente-1'
const SERVICO_ID = 'servico-1'
const REGUA_ID = 'regua-1'

function makeAgendamento(overrides: Record<string, unknown> = {}) {
  const a: any = {
    id: 'agend-1',
    salonId: SALON_ID,
    profissionalId: PROF_EXEC_ID,
    servicoId: SERVICO_ID,
    status: 'agendado',
    profissional: {
      id: PROF_EXEC_ID,
      nome: 'Joana',
      geraFinanceiro: true,
      tipoVinculo: 'comissionada',
      aluguelMensal: 0,
    },
    servico: {
      id: SERVICO_ID,
      nome: 'Corte Feminino',
      precoBase: 80,
      duracaoMinutos: 60,
    },
    adicionais: [],
    ...overrides,
  }
  return { ...a, clienteId: CLIENTE_ID, cliente: { id: CLIENTE_ID, salonId: SALON_ID }, profissional: { salonId: SALON_ID, ...a.profissional }, servico: { salonId: SALON_ID, ...a.servico }, adicionais:a.adicionais.map((e:any)=>({ ...e, adicionalId:e.adicional.id, fornecedorId:e.fornecedorId ?? null, adicional:{salonId:SALON_ID,duracaoMinutos:0,...e.adicional} })) }
}

function makeRequest(body: Record<string, unknown>, headers: Record<string, string> = {}) {
  const role = headers['x-user-role'] ?? (headers['x-profissional-id'] ? 'profissional' : 'gestor')
  const userId = headers['x-user-id'] ?? (role === 'profissional' ? 'user-prof-1' : 'user-gestor-1')
  return new Request('http://localhost:3000/api/atendimentos/fechar', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-salon-id': SALON_ID,
      'x-user-id': userId,
      'x-user-role': role,
      ...headers,
    },
    body: JSON.stringify(body),
  })
}

// ─── Mocks ─────────────────────────────────────────────────

const mockFindFirst = vi.fn()
const mockFindMany = vi.fn()
const mockUpdate = vi.fn()
const mockUpdateMany = vi.fn()
const mockCreate = vi.fn()
const mockCreateMany = vi.fn()
const mockUpsert = vi.fn()
const mockUsuarioFindUnique = vi.fn(async ({ where }: { where: { id: string; salonId: string } }) => where.id === 'user-prof-1'
  ? { id: where.id, salonId: where.salonId, papel: 'profissional', profissionalId: PROF_EXEC_ID, profissional: { salonId: where.salonId, ativo: true } }
  : { id: where.id, salonId: where.salonId, papel: 'gestor', profissionalId: null, profissional: null })

vi.mock('@/lib/db', () => ({
  db: {
    usuario: { findUnique: (...args: unknown[]) => mockUsuarioFindUnique(...args as [{ where: { id: string; salonId: string } }]) },
    agendamento: {
      findFirst: (...args: unknown[]) => mockFindFirst(...args),
      update: (...args: unknown[]) => mockUpdate(...args),
      updateMany: (...args: unknown[]) => mockUpdateMany(...args),
    },
    reguaComissao: {
      findMany: (...args: unknown[]) => mockFindMany(...args),
    },
    reguaComissaoAdicional: {
      findMany: (...args: unknown[]) => mockFindMany(...args),
    },
    pagamento: { create: (...args: unknown[]) => mockCreate(...args) },
    comissao: { create: (...args: unknown[]) => mockCreate(...args) },
    comissaoBeneficiario: { createMany: (...args: unknown[]) => mockCreateMany(...args) },
    saldoProfissional: { findFirst:vi.fn().mockResolvedValue(null), create:(...args:unknown[])=>mockUpsert(...args), update:(...args:unknown[])=>mockUpsert(...args) },
    ledger: { create: (...args: unknown[]) => mockCreate(...args) },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        usuario: { findUnique: (...args: unknown[]) => mockUsuarioFindUnique(...args as [{ where: { id: string; salonId: string } }]) },
        idempotentOperation: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn(), update: vi.fn() },
        domainEventOutbox: { create: vi.fn() },
        profissional: { findFirst: vi.fn().mockResolvedValue({id:PROF_EXEC_ID, salonId:SALON_ID}) },
        reguaComissao: { findMany: (...args:unknown[])=>mockFindMany(...args) },
        reguaComissaoAdicional: { findMany: (...args:unknown[])=>mockFindMany(...args) },
        regraRepasse: { findFirst: vi.fn().mockResolvedValue(null) },
        salon: { findFirst: vi.fn().mockResolvedValue({timeZone:'America/Sao_Paulo'}) },
        agendamento: {
          findFirst: (...args:unknown[])=>mockFindFirst(...args),
          update: (...args: unknown[]) => mockUpdate(...args),
          updateMany: (...args: unknown[]) => mockUpdateMany(...args),
        },
        pagamento: { create: (...args: unknown[]) => mockCreate(...args) },
        comissao: { create: (...args: unknown[]) => mockCreate(...args) },
        comissaoBeneficiario: { createMany: (...args: unknown[]) => mockCreateMany(...args) },
        saldoProfissional: { findFirst:vi.fn().mockResolvedValue(null), create:(...args:unknown[])=>mockUpsert(...args), update:(...args:unknown[])=>mockUpsert(...args) },
        ledger: { create: (...args: unknown[]) => mockCreate(...args) },
      }
      return fn(tx)
    },
  },
}))

// ─── Tests ─────────────────────────────────────────────────

describe('POST /api/atendimentos/fechar', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUpdateMany.mockResolvedValue({ count: 1 })
    mockFindMany.mockResolvedValue([
      { id: REGUA_ID, nome: 'Preco Cheio', percentualA: 20, percentualB: 20, percentualC: 60 },
    ])
  })

  // ── Validacoes ──

  it('400 se faltar agendamentoId', async () => {
    const res = await POST(makeRequest({ formaPagamento: 'pix' }))
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.erro).toContain('obrigatorios')
  })

  it('400 se faltar formaPagamento', async () => {
    const res = await POST(makeRequest({ agendamentoId: 'x' }))
    expect(res.status).toBe(400)
  })

  it('404 se agendamento nao existe', async () => {
    mockFindFirst.mockResolvedValue(null)
    const res = await POST(makeRequest({
      agendamentoId: 'inexistente',
      formaPagamento: 'pix',
    }))
    expect(res.status).toBe(404)
  })

  it('400 se agendamento ja esta finalizado', async () => {
    mockFindFirst.mockResolvedValue(makeAgendamento({ status: 'finalizado' }))
    const res = await POST(makeRequest({
      agendamentoId: 'agend-1',
      formaPagamento: 'pix',
    }))
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.erro).toContain('finalizado')
  })

  it('400 se servico nao tem reguas', async () => {
    mockFindFirst.mockResolvedValue(makeAgendamento())
    mockFindMany.mockResolvedValue([]) // sem reguas
    const res = await POST(makeRequest({
      agendamentoId: 'agend-1',
      formaPagamento: 'pix',
    }))
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.erro).toContain('Nenhuma regua')
  })

  // ── Fluxo feliz: comissionada, preco cheio ──

  it('200 — salao fornece: R$80, 20%A/20%B/60%C, pix → A absorve B, profissional recebe C', async () => {
    mockFindFirst.mockResolvedValue(makeAgendamento())
    mockUpdate.mockResolvedValue({})
    mockCreate.mockResolvedValue({ id: 'x' })
    mockCreateMany.mockResolvedValue({ count: 2 })
    mockUpsert.mockResolvedValue({})

    const res = await POST(makeRequest({
      agendamentoId: 'agend-1',
      formaPagamento: 'pix',
    }))

    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.status).toBe('finalizado')
    expect(data.valorTotal).toBe(80)
    expect(data.comissao.fatiaA).toBe(32)
    expect(data.comissao.fatiaB).toBe(0)
    expect(data.comissao.fatiaC).toBe(48)
    expect(data.comissao.totalProfissional).toBe(48)
    expect(data.comissao.lucroSalao).toBe(32)
    expect(mockCreateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.arrayContaining([
        expect.objectContaining({ tipo: 'salao', profissionalId: null, valor: 32 }),
        expect.objectContaining({ tipo: 'execucao', profissionalId: PROF_EXEC_ID, valor: 48 }),
      ]),
    }))
  })

  // ── Sublocada ──

  it('200 — sublocada → valorTotal=preco, comissao=0, lucroSalao=0', async () => {
    mockFindFirst.mockResolvedValue(makeAgendamento({
      profissional: {
        id: PROF_EXEC_ID,
        nome: 'Marta',
        geraFinanceiro: false,
        tipoVinculo: 'sublocada',
        aluguelMensal: 500,
      },
    }))

    const res = await POST(makeRequest({
      agendamentoId: 'agend-1',
      formaPagamento: 'pix',
    }))

    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.status).toBe('finalizado')
    expect(data.valorTotal).toBe(80)
    expect(data.comissao.fatiaA).toBe(0)
    expect(data.comissao.fatiaC).toBe(0)
    expect(data.comissao.totalProfissional).toBe(0)
    expect(data.comissao.lucroSalao).toBe(0)
    expect(mockUpsert).not.toHaveBeenCalled()
  })

  // ── Com adicional modo fixo ──

  it('200 — com adicional fixo R$15, valorFixo=10, total=95', async () => {
    const agend = makeAgendamento({
      adicionais: [{
        id: 'aa-1',
        profissionalId: PROF_EXEC_ID,
        adicional: {
          id: 'adic-1',
          nome: 'Hidratacao',
          preco: 15,
          modoComissao: 'fixo',
          valorFixo: 10,
        },
      }],
    })
    mockFindFirst.mockResolvedValue(agend)
    mockUpdate.mockResolvedValue({})
    mockCreate.mockResolvedValue({ id: 'x' })
    mockCreateMany.mockResolvedValue({ count: 2 })
    mockUpsert.mockResolvedValue({})

    const res = await POST(makeRequest({
      agendamentoId: 'agend-1',
      formaPagamento: 'pix',
    }))

    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.valorTotal).toBe(95) // 80 + 15
  })

  // ── Com adicional modo herda ──

  it('200 — adicional herda, total=105', async () => {
    const agend = makeAgendamento({
      adicionais: [{
        id: 'aa-2',
        profissionalId: PROF_EXEC_ID,
        adicional: {
          id: 'adic-2',
          nome: 'Extra',
          preco: 25,
          modoComissao: 'herda',
          valorFixo: 0,
        },
      }],
    })
    mockFindFirst.mockResolvedValue(agend)
    mockUpdate.mockResolvedValue({})
    mockCreate.mockResolvedValue({ id: 'x' })
    mockCreateMany.mockResolvedValue({ count: 2 })
    mockUpsert.mockResolvedValue({})

    const res = await POST(makeRequest({
      agendamentoId: 'agend-1',
      formaPagamento: 'pix',
    }))

    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.valorTotal).toBe(105) // 80 + 25
  })

  // ── Verifica transacao chamadas e idempotencia / permissao ──

  it('chama upsert saldo e updateMany agendamento', async () => {
    mockFindFirst.mockResolvedValue(makeAgendamento())
    mockUpdateMany.mockResolvedValue({ count: 1 })
    mockCreate.mockResolvedValue({ id: 'gen-id' })
    mockCreateMany.mockResolvedValue({ count: 2 })
    mockUpsert.mockResolvedValue({})

    await POST(makeRequest({
      agendamentoId: 'agend-1',
      formaPagamento: 'pix',
    }))

    expect(mockUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'agend-1', salonId: 'salon-1', status: 'agendado' }, data: { status: 'finalizado' } })
    )
    expect(mockUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ profissionalId: PROF_EXEC_ID, salonId:SALON_ID }),
      })
    )
  })

  it('409 se updateMany retornar 0 (fechamento concorrente / ja finalizado)', async () => {
    mockFindFirst.mockResolvedValue(makeAgendamento())
    mockUpdateMany.mockResolvedValue({ count: 0 })

    const res = await POST(makeRequest({
      agendamentoId: 'agend-1',
      formaPagamento: 'pix',
    }))

    expect(res.status).toBe(409)
    const data = await res.json()
    expect(data.erro).toContain('finalizado')
  })

  it('403 se papel profissional tentar fechar agendamento de outro profissional', async () => {
    mockFindFirst.mockResolvedValue(makeAgendamento({ profissionalId: 'outro-prof' }))

    const res = await POST(makeRequest(
      { agendamentoId: 'agend-1', formaPagamento: 'pix' },
      { 'x-user-role': 'profissional', 'x-profissional-id': PROF_EXEC_ID }
    ))

    expect(res.status).toBe(403)
    const data = await res.json()
    expect(data.erro).toContain('profissional so pode fechar comanda propria')
  })
})
