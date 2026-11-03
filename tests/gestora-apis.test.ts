/**
 * TDD — Testes das APIs da Gestora
 * - GET/POST /api/clientes
 * - GET/POST/PUT/DELETE /api/profissionais
 * - GET /api/agenda
 * - GET/PUT /api/configuracoes
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { GET as ClientesGet, POST as ClientesPost } from '@/app/api/clientes/route'
import { GET as ProfGet, POST as ProfPost, PUT as ProfPut, DELETE as ProfDelete } from '@/app/api/profissionais/route'
import { GET as AgendaGet } from '@/app/api/agenda/route'
import { GET as ConfigGet, PUT as ConfigPut } from '@/app/api/configuracoes/route'

// ─── Mocks ────────────────────────────────────────────────

const mockClienteFindMany = vi.fn()
const mockClienteCreate = vi.fn()

const mockProfFindMany = vi.fn()
const mockProfFindFirst = vi.fn()
const mockProfCreate = vi.fn()
const mockProfUpdate = vi.fn()
const mockAgendamentoCount = vi.fn()

const mockAgendaFindMany = vi.fn()

const mockSalonFindUnique = vi.fn()
const mockSalonFindFirst = vi.fn()
const mockSalonUpdate = vi.fn()

vi.mock('@/shared/serializable-retry/with-serializable-tx', () => ({withSerializableTx:(client:any,fn:(tx:any)=>unknown)=>fn(client)}))

vi.mock('@/lib/db', () => ({
  db: {
    usuario: { findUnique: async (args: {where:{id:string;salonId:string}}) => ({id:args.where.id,salonId:args.where.salonId,papel:'gestor',profissionalId:null,profissional:null}) },
    configuracaoHistorico: { create: async () => ({}) },
    cliente: {
      findMany: (...a: unknown[]) => mockClienteFindMany(...a),
      create: (...a: unknown[]) => mockClienteCreate(...a),
    },
    profissional: {
      findMany: (...a: unknown[]) => mockProfFindMany(...a),
      findFirst: (...a: unknown[]) => mockProfFindFirst(...a),
      create: (...a: unknown[]) => mockProfCreate(...a),
      update: (...a: unknown[]) => mockProfUpdate(...a),
    },
    agendamento: {
      findMany: (...a: unknown[]) => mockAgendaFindMany(...a),
      count: (...a: unknown[]) => mockAgendamentoCount(...a),
    },
    salon: {
      findUnique: (...a: unknown[]) => mockSalonFindUnique(...a),
      findFirst: (...a: unknown[]) => mockSalonFindFirst(...a),
      update: (...a: unknown[]) => mockSalonUpdate(...a),
    },
  },
}))

function makeReq(url: string, headers: Record<string, string> = {}, body?: Record<string, unknown>, method = 'GET') {
  const authHeaders: Record<string, string> = headers['x-salon-id']
    ? { 'x-user-id': 'user-gestor-1', 'x-user-role': 'gestor', ...headers }
    : headers
  const init: RequestInit = {
    method,
    headers: { 'Content-Type': 'application/json', ...authHeaders },
  }
  if (body) init.body = JSON.stringify(body)
  return new Request(`http://localhost:3000${url}`, init)
}

// ============================================================
// GET/POST /api/clientes
// ============================================================

describe('GET /api/clientes', () => {
  it('200 — retorna lista de clientes', async () => {
    mockSalonFindUnique.mockResolvedValue({ timeZone: 'America/Sao_Paulo', cicloRetornoPadraoDias: 30 })
    mockClienteFindMany.mockResolvedValue([
      { id: 'c1', nome: 'Ana', telefone: '11999999999', ativo: true, agendamentos: [] },
      { id: 'c2', nome: 'Bia', telefone: '11888888888', ativo: true, agendamentos: [] },
    ])
    const res = await ClientesGet(makeReq('/api/clientes', { 'x-salon-id': 'salon-1' }))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.itens).toHaveLength(2)
    expect(data.itens[0].nome).toBe('Ana')
    expect(data.nextCursor).toBeNull()
  })
})

describe('POST /api/clientes', () => {
  beforeEach(() => vi.clearAllMocks())

  it('400 se faltar nome', async () => {
    const res = await ClientesPost(makeReq('/api/clientes', { 'x-salon-id':'s1' }, { telefone: '11999999999' }, 'POST'))
    expect(res.status).toBe(400)
  })

  it('401 se sem x-salon-id', async () => {
    const res = await ClientesPost(makeReq('/api/clientes', {}, { nome: 'Ana' }, 'POST'))
    expect(res.status).toBe(401)
  })

  it('201 — cria cliente com sucesso', async () => {
    mockClienteCreate.mockResolvedValue({
      id: 'c-novo', nome: 'Carla', telefone: '11777777777', salonId: 'salon-1',
    })
    const res = await ClientesPost(makeReq(
      '/api/clientes',
      { 'x-salon-id': 'salon-1' },
      { nome: 'Carla', telefone: '11777777777' },
      'POST',
    ))
    expect(res.status).toBe(201)
    const data = await res.json()
    expect(data.nome).toBe('Carla')
  })
})

// ============================================================
// GET/POST/PUT/DELETE /api/profissionais
// ============================================================

describe('GET /api/profissionais', () => {
  it('200 — retorna lista de profissionais ativos', async () => {
    mockProfFindMany.mockResolvedValue([
      { id: 'p1', nome: 'Joana', tipoVinculo: 'comissionada', geraFinanceiro: true, aluguelMensal: 0 },
    ])
    const res = await ProfGet(makeReq('/api/profissionais', { 'x-salon-id': 's1' }))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data).toHaveLength(1)
    expect(data[0].nome).toBe('Joana')
  })
})

describe('POST /api/profissionais', () => {
  beforeEach(() => vi.clearAllMocks())

  it('400 se faltar nome', async () => {
    const res = await ProfPost(makeReq('/api/profissionais', { 'x-salon-id':'s1' }, { tipoVinculo: 'comissionada' }, 'POST'))
    expect(res.status).toBe(400)
  })

  it('400 se tipoVinculo invalido', async () => {
    const res = await ProfPost(makeReq('/api/profissionais', { 'x-salon-id':'s1' }, { nome: 'Ana', tipoVinculo: 'autonoma' }, 'POST'))
    expect(res.status).toBe(400)
    expect((await res.json()).erro).toContain('invalido')
  })

  it('201 — cria comissionada (geraFinanceiro=true)', async () => {
    mockProfCreate.mockResolvedValue({
      id: 'p-new', nome: 'Ana', tipoVinculo: 'comissionada', geraFinanceiro: true, aluguelMensal: 0,
    })
    const res = await ProfPost(makeReq(
      '/api/profissionais',
      { 'x-salon-id': 's1' },
      { nome: 'Ana', tipoVinculo: 'comissionada' },
      'POST',
    ))
    expect(res.status).toBe(201)
    const data = await res.json()
    expect(data.geraFinanceiro).toBe(true)
  })

  it('201 — cria sublocada (geraFinanceiro=false)', async () => {
    mockProfCreate.mockResolvedValue({
      id: 'p-new2', nome: 'Bia', tipoVinculo: 'sublocada', geraFinanceiro: false, aluguelMensal: 500,
    })
    const res = await ProfPost(makeReq(
      '/api/profissionais',
      { 'x-salon-id': 's1' },
      { nome: 'Bia', tipoVinculo: 'sublocada', aluguelMensal: 500 },
      'POST',
    ))
    expect(res.status).toBe(201)
    expect((await res.json()).geraFinanceiro).toBe(false)
  })
})

describe('PUT /api/profissionais', () => {
  beforeEach(() => vi.clearAllMocks())

  it('400 se faltar id', async () => {
    const res = await ProfPut(makeReq('/api/profissionais', { 'x-salon-id':'s1' }, { nome: 'Novo Nome' }, 'PUT'))
    expect(res.status).toBe(400)
  })

  it('404 se profissional nao encontrado', async () => {
    mockProfFindFirst.mockResolvedValue(null)
    const res = await ProfPut(makeReq('/api/profissionais', { 'x-salon-id': 's1' }, { id: 'nao-existe', nome: 'X' }, 'PUT'))
    expect(res.status).toBe(404)
  })

  it('gestora grava, consulta e remove a chave Pix no salão autenticado', async () => {
    mockProfFindFirst.mockResolvedValue({ id:'p1', salonId:'s1' })
    mockProfUpdate.mockImplementation(async ({data}: {data:{chavePix:string|null}}) => ({id:'p1',nome:'Joana',tipoVinculo:'comissionada',geraFinanceiro:true,aluguelMensal:0,chavePix:data.chavePix}))
    for (const chavePix of ['joana@example.com', null]) {
      const res=await ProfPut(makeReq('/api/profissionais',{'x-salon-id':'s1'},{id:'p1',chavePix},'PUT'))
      expect(res.status).toBe(200)
      expect(await res.json()).toHaveProperty('chavePix',chavePix)
      expect(mockProfUpdate).toHaveBeenLastCalledWith({where:{id:'p1',salonId:'s1'},data:{chavePix}})
    }
    expect(mockProfFindFirst).toHaveBeenCalledWith({where:{id:'p1',salonId:'s1'}})
  })

  it.each(['profissional','recepcionista'])('nega consulta e alteração de chaves a %s', async role => {
    const headers={'x-salon-id':'s1','x-user-role':role,...(role==='profissional'?{'x-profissional-id':'p1'}:{})}
    expect((await ProfGet(makeReq('/api/profissionais',headers))).status).toBe(403)
    expect((await ProfPut(makeReq('/api/profissionais',headers,{id:'p1',chavePix:'segredo'},'PUT'))).status).toBe(403)
    expect(mockProfUpdate).not.toHaveBeenCalled()
  })

  it('200 — atualiza nome com sucesso', async () => {
    mockProfFindFirst.mockResolvedValue({ id: 'p1', salonId: 's1' })
    mockProfUpdate.mockResolvedValue({
      id: 'p1', nome: 'Joana Silva', tipoVinculo: 'comissionada', geraFinanceiro: true, aluguelMensal: 0,
    })
    const res = await ProfPut(makeReq(
      '/api/profissionais',
      { 'x-salon-id': 's1' },
      { id: 'p1', nome: 'Joana Silva' },
      'PUT',
    ))
    expect(res.status).toBe(200)
    expect((await res.json()).nome).toBe('Joana Silva')
  })
})

describe('DELETE /api/profissionais', () => {
  beforeEach(() => vi.clearAllMocks())

  it('400 se faltar id', async () => {
    const res = await ProfDelete(makeReq('/api/profissionais?id=', { 'x-salon-id': 's1' }, undefined, 'DELETE'))
    expect(res.status).toBe(400)
  })

  it('404 se profissional nao encontrado', async () => {
    mockProfFindFirst.mockResolvedValue(null)
    const res = await ProfDelete(makeReq('/api/profissionais?id=p99', { 'x-salon-id': 's1' }, undefined, 'DELETE'))
    expect(res.status).toBe(404)
  })

  it('400 se tem agendamentos pendentes', async () => {
    mockProfFindFirst.mockResolvedValue({ id: 'p1', salonId: 's1' })
    mockAgendamentoCount.mockResolvedValue(3)
    const res = await ProfDelete(makeReq('/api/profissionais?id=p1', { 'x-salon-id': 's1' }, undefined, 'DELETE'))
    expect(res.status).toBe(400)
    expect((await res.json()).erro).toContain('3')
  })

  it('200 — desativa profissional (soft delete)', async () => {
    mockProfFindFirst.mockResolvedValue({ id: 'p1', salonId: 's1' })
    mockAgendamentoCount.mockResolvedValue(0)
    mockProfUpdate.mockResolvedValue({})
    const res = await ProfDelete(makeReq('/api/profissionais?id=p1', { 'x-salon-id': 's1' }, undefined, 'DELETE'))
    expect(res.status).toBe(200)
    expect((await res.json()).ok).toBe(true)
  })
})

// ============================================================
// GET /api/agenda
// ============================================================

describe('GET /api/agenda', () => {
  it('200 — retorna agenda do dia', async () => {
    mockAgendaFindMany.mockResolvedValue([
      {
        id: 'ag-1',
        dataHora: new Date('2025-01-15T09:00:00'),
        cliente: { nome: 'Ana' },
        profissional: { nome: 'Joana' },
        servico: { nome: 'Corte', precoBase: 80, id: 's1' },
        servicoId: 's1',
        adicionais: [{ adicional: { nome: 'Hidratacao' } }],
        status: 'agendado',
      },
    ])
    const res = await AgendaGet(makeReq('/api/agenda?data=2025-01-15', { 'x-salon-id': 's1' }))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.agendamentos).toHaveLength(1)
    expect(data.agendamentos[0].cliente).toBe('Ana')
    expect(data.agendamentos[0].profissional).toBe('Joana')
    expect(data.agendamentos[0].adicionais).toContain('Hidratacao')
  })

  it('200 — mes: retorna datas com agendamentos', async () => {
    mockAgendaFindMany.mockResolvedValue([
      { dataHora: new Date('2025-01-15T10:00:00') },
      { dataHora: new Date('2025-01-20T14:00:00') },
    ])
    const res = await AgendaGet(makeReq('/api/agenda?mes=2025-01', { 'x-salon-id': 's1' }))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.datas).toContain('2025-01-15')
    expect(data.datas).toContain('2025-01-20')
  })
})

// ============================================================
// GET/PUT /api/configuracoes
// ============================================================

describe('GET /api/configuracoes', () => {
  it('200 — retorna config do salao', async () => {
    mockSalonFindUnique.mockResolvedValue({
      id: 's1', nome: 'Salao Teste', slug: 'salao-teste',
      tema: null, horaAbertura: 480, horaFechamento: 1200,
    })
    const res = await ConfigGet(makeReq('/api/configuracoes', { 'x-salon-id': 's1' }))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.nome).toBe('Salao Teste')
    expect(data.horaAbertura).toBe(480)
  })

  it('404 se salao nao encontrado', async () => {
    mockSalonFindUnique.mockResolvedValue(null)
    const res = await ConfigGet(makeReq('/api/configuracoes', { 'x-salon-id': 'nao' }))
    expect(res.status).toBe(404)
  })
})

describe('PUT /api/configuracoes', () => {
  beforeEach(() => vi.clearAllMocks())

  it('401 se sem x-salon-id', async () => {
    const res = await ConfigPut(makeReq('/api/configuracoes', {}, { nome: 'X' }, 'PUT'))
    expect(res.status).toBe(401)
  })

  it('400 se nome vazio', async () => {
    mockSalonFindUnique.mockResolvedValue({ id: 's1' })
    const res = await ConfigPut(makeReq('/api/configuracoes', { 'x-salon-id': 's1' }, { nome: '   ' }, 'PUT'))
    expect(res.status).toBe(400)
  })

  it('400 se slug invalido (caracteres especiais)', async () => {
    mockSalonFindUnique.mockResolvedValue({ id: 's1', nome: 'Salao', slug: 's', horaAbertura: 480, horaFechamento: 1200 })
    // "INVALIDO" -> toLowerCase = "invalido" que PASSA na regex
    // Usamos um slug que realmente falha na regex
    const res = await ConfigPut(makeReq('/api/configuracoes', { 'x-salon-id': 's1' }, { slug: 'meu salão!' }, 'PUT'))
    expect(res.status).toBe(400)
  })

  it('400 se horaFechamento <= horaAbertura', async () => {
    mockSalonFindUnique.mockResolvedValue({ id: 's1', horaAbertura: 480, horaFechamento: 1200 })
    const res = await ConfigPut(makeReq('/api/configuracoes', { 'x-salon-id': 's1' }, {
      horaAbertura: 600,
      horaFechamento: 600,
    }, 'PUT'))
    expect(res.status).toBe(400)
    expect((await res.json()).erro).toContain('fechamento')
  })

  it('200 — atualiza nome com sucesso', async () => {
    mockSalonFindUnique.mockResolvedValue({ id: 's1', nome: 'Antigo', slug: 's', horaAbertura: 480, horaFechamento: 1200 })
    mockSalonUpdate.mockImplementation(async () => {
      const updated = { id: 's1', nome: 'Novo Nome', slug: 's', tema: null, horaAbertura: 480, horaFechamento: 1200 }
      mockSalonFindUnique.mockResolvedValue(updated)
      return updated
    })
    const res = await ConfigPut(makeReq('/api/configuracoes', { 'x-salon-id': 's1' }, { nome: 'Novo Nome' }, 'PUT'))
    expect(res.status).toBe(200)
    expect((await res.json()).nome).toBe('Novo Nome')
  })
})

describe('configurações v3', () => {
 it('rejeita faixa inválida e papel profissional', async () => {
  const invalid = await ConfigPut(makeReq('/api/configuracoes', {'x-salon-id':'s1'}, {secao:'agenda-online',dados:{janelaReservaDias:0}}, 'PUT'))
  expect(invalid.status).toBe(400)
  const forbidden = await ConfigGet(makeReq('/api/configuracoes?secao=dinheiro', {'x-salon-id':'s1','x-user-role':'profissional','x-profissional-id':'p'}))
  expect(forbidden.status).toBe(403)
 })
})
