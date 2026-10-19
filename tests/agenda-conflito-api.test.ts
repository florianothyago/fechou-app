/**
 * TDD — Testes de conflito de agenda nas APIs
 * Cobre sobreposição real de intervalos, inclusive quando o agendamento existente
 * começa antes do novo horário solicitado.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { POST as AgendaPost } from '@/app/api/agenda/route'
import { POST as AgendarPublicoPost } from '@/app/api/agendar/[slug]/route'
import { GET as DisponibilidadeGet } from '@/app/api/agenda/disponibilidade/route'

const mockSalonFindUnique = vi.fn()
const mockProfissionalFindFirst = vi.fn()
const mockServicoFindFirst = vi.fn()
const mockClienteCreate = vi.fn()
const mockAgendamentoFindMany = vi.fn()
const mockTransaction = vi.fn()
const mockTxAgendamentoFindMany = vi.fn()
const mockTxAgendamentoCreate = vi.fn()
const mockTxAgendamentoAdicionalCreate = vi.fn()

vi.mock('@/lib/db', () => ({
  db: {
    salon: {
      findUnique: (...args: unknown[]) => mockSalonFindUnique(...args),
    },
    profissional: {
      findFirst: (...args: unknown[]) => mockProfissionalFindFirst(...args),
    },
    servico: {
      findFirst: (...args: unknown[]) => mockServicoFindFirst(...args),
    },
    cliente: {
      create: (...args: unknown[]) => mockClienteCreate(...args),
    },
    agendamento: {
      findMany: (...args: unknown[]) => mockAgendamentoFindMany(...args),
    },
    $transaction: (...args: unknown[]) => mockTransaction(...args),
  },
}))

const servicoBase = {
  id: 'serv-1',
  salonId: 'salon-a',
  nome: 'Corte',
  precoBase: 80,
  duracaoMinutos: 60,
  upsells: [],
}

const agendamentoExistente = {
  id: 'ag-existente',
  salonId: 'salon-a',
  profissionalId: 'prof-1',
  dataHora: new Date(Date.UTC(2026, 6, 10, 9, 0, 0)),
  status: 'agendado',
  servico: { duracaoMinutos: 60 },
  adicionais: [],
}

function makePostRequest(url: string, body: Record<string, unknown>, headers: Record<string, string> = {}) {
  const authHeaders: Record<string, string> = headers['x-salon-id']
    ? { 'x-user-id': 'user-gestor-1', 'x-user-role': 'gestor', ...headers }
    : headers
  return new Request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(body),
  })
}

describe('conflito de agenda nas APIs', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockTransaction.mockImplementation(async (callback: (tx: unknown) => Promise<unknown>) => callback({
      cliente: {
        create: (...args: unknown[]) => mockClienteCreate(...args),
      },
      agendamento: {
        findMany: (...args: unknown[]) => mockTxAgendamentoFindMany(...args),
        create: (...args: unknown[]) => mockTxAgendamentoCreate(...args),
      },
      agendamentoAdicional: {
        create: (...args: unknown[]) => mockTxAgendamentoAdicionalCreate(...args),
      },
    }))
    mockTxAgendamentoCreate.mockResolvedValue({
      id: 'ag-criado',
      cliente: { nome: 'Cliente Nova' },
      profissional: { nome: 'Ana' },
      servico: { nome: 'Corte', precoBase: 80 },
    })
    mockSalonFindUnique.mockResolvedValue({
      id: 'salon-a',
      nome: 'Salao A',
      slug: 'salao-a',
      horaAbertura: 480,
      horaFechamento: 1200,
    })
    mockProfissionalFindFirst.mockResolvedValue({
      id: 'prof-1',
      salonId: 'salon-a',
      nome: 'Ana',
      ativo: true,
    })
    mockServicoFindFirst.mockResolvedValue(servicoBase)
    mockClienteCreate.mockResolvedValue({
      id: 'cliente-1',
      salonId: 'salon-a',
      nome: 'Cliente Nova',
    })
    mockTxAgendamentoFindMany.mockResolvedValue([agendamentoExistente])
    mockTxAgendamentoCreate.mockResolvedValue({
      id: 'ag-criado',
      cliente: { nome: 'Cliente Nova' },
      profissional: { nome: 'Ana' },
      servico: { nome: 'Corte', precoBase: 80 },
    })
  })

  it('POST público retorna 400 para dia inexistente, antes de abrir transação', async () => {
    const res = await AgendarPublicoPost(makePostRequest('http://localhost/api/agendar/salao-a', {
      profissionalId: 'prof-1', servicoId: 'serv-1', dataHora: '2026-02-29T10:00', clienteNome: 'Cliente',
    }), { params: Promise.resolve({ slug: 'salao-a' }) })
    expect(res.status).toBe(400)
    expect(mockTransaction).not.toHaveBeenCalled()
  })

  it('POST /api/agenda bloqueia quando agendamento existente começa antes e sobrepoe o novo horario', async () => {
    const res = await AgendaPost(makePostRequest(
      'http://localhost:3000/api/agenda',
      {
        profissionalId: 'prof-1',
        servicoId: 'serv-1',
        dataHora: '2026-07-10T09:30:00',
        clienteNome: 'Cliente Nova',
      },
      { 'x-salon-id': 'salon-a' },
    ))

    expect(res.status).toBe(409)
    expect((await res.json()).erro).toContain('Horario indisponivel')
    expect(mockTxAgendamentoFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        salonId: 'salon-a',
        profissionalId: 'prof-1',
        status: { in: ['agendado', 'bloqueado'] },
      }),
      include: expect.objectContaining({
        servico: true,
        adicionais: { include: { adicional: true } },
      }),
    }))
    expect(mockTxAgendamentoCreate).not.toHaveBeenCalled()
  })

  it('POST /api/agendar/[slug] bloqueia quando agendamento existente começa antes e sobrepoe o novo horario', async () => {
    const res = await AgendarPublicoPost(
      makePostRequest(
        'http://localhost:3000/api/agendar/salao-a',
        {
          profissionalId: 'prof-1',
          servicoId: 'serv-1',
          dataHora: '2026-07-10T09:30:00',
          clienteNome: 'Cliente Nova',
        },
      ),
      { params: Promise.resolve({ slug: 'salao-a' }) },
    )

    expect(res.status).toBe(409)
    expect((await res.json()).erro).toContain('Horario indisponivel')
    expect(mockTransaction).toHaveBeenCalledWith(expect.any(Function), expect.objectContaining({ isolationLevel: 'Serializable' }))
    expect(mockTxAgendamentoFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        salonId: 'salon-a',
        profissionalId: 'prof-1',
        status: { in: ['agendado', 'bloqueado'] },
      }),
      include: expect.objectContaining({
        servico: true,
        adicionais: { include: { adicional: true } },
      }),
    }))
    expect(mockTxAgendamentoCreate).not.toHaveBeenCalled()
  })

  it('GET /api/agenda/disponibilidade resolve o salonId pelo slug', async () => {
    mockAgendamentoFindMany.mockResolvedValue([])
    mockSalonFindUnique.mockResolvedValue({
      id: 'salon-a',
      slug: 'salao-a',
      horaAbertura: 480,
      horaFechamento: 1200,
    })
    mockProfissionalFindFirst.mockResolvedValue({ id: 'prof-1' })

    const res = await DisponibilidadeGet(new Request(
      'http://localhost:3000/api/agenda/disponibilidade?slug=salao-a&profissionalId=prof-1&data=2026-07-10&duracaoServico=60',
    ))

    expect(res.status).toBe(200)
    expect(mockAgendamentoFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        salonId: 'salon-a',
        profissionalId: 'prof-1',
        status: { in: ['agendado', 'bloqueado'] },
      }),
    }))
  })

  it('GET /api/agenda/disponibilidade respeita a duracao explicita de um bloqueio', async () => {
    mockAgendamentoFindMany.mockResolvedValue([{
      ...agendamentoExistente,
      status: 'bloqueado',
      duracaoMinutos: 120,
    }])
    mockSalonFindUnique.mockResolvedValue({
      id: 'salon-a',
      slug: 'salao-a',
      horaAbertura: 480,
      horaFechamento: 1200,
    })
    mockProfissionalFindFirst.mockResolvedValue({ id: 'prof-1' })

    const res = await DisponibilidadeGet(new Request(
      'http://localhost:3000/api/agenda/disponibilidade?slug=salao-a&profissionalId=prof-1&data=2026-07-10&duracaoServico=60',
    ))

    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.slots).not.toContain('09:00')
    expect(data.slots).not.toContain('09:30')
    expect(data.slots).not.toContain('10:00')
    expect(data.slots).toContain('11:00')
  })
})
