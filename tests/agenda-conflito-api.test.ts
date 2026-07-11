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
  dataHora: new Date('2026-07-10T09:00:00'),
  status: 'agendado',
  servico: { duracaoMinutos: 60 },
  adicionais: [],
}

function makePostRequest(url: string, body: Record<string, unknown>, headers: Record<string, string> = {}) {
  return new Request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })
}

describe('conflito de agenda nas APIs', () => {
  beforeEach(() => {
    vi.clearAllMocks()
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
    mockAgendamentoFindMany.mockResolvedValue([agendamentoExistente])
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
    expect(mockAgendamentoFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        salonId: 'salon-a',
        profissionalId: 'prof-1',
        status: { in: ['agendado'] },
      }),
      include: expect.objectContaining({
        servico: true,
        adicionais: { include: { adicional: true } },
      }),
    }))
    expect(mockTransaction).not.toHaveBeenCalled()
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
    expect(mockAgendamentoFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        salonId: 'salon-a',
        profissionalId: 'prof-1',
        status: { in: ['agendado'] },
      }),
      include: expect.objectContaining({
        servico: true,
        adicionais: { include: { adicional: true } },
      }),
    }))
    expect(mockTransaction).not.toHaveBeenCalled()
  })

  it('GET /api/agenda/disponibilidade filtra agendamentos pelo salonId da sessao', async () => {
    mockAgendamentoFindMany.mockResolvedValue([])

    const res = await DisponibilidadeGet(new Request(
      'http://localhost:3000/api/agenda/disponibilidade?profissionalId=prof-1&data=2026-07-10&duracaoServico=60',
      { headers: { 'x-salon-id': 'salon-a' } },
    ))

    expect(res.status).toBe(200)
    expect(mockAgendamentoFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        salonId: 'salon-a',
        profissionalId: 'prof-1',
        status: 'agendado',
      }),
    }))
  })
})
