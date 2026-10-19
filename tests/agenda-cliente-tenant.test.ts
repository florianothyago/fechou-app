import { beforeEach, describe, expect, it, vi } from 'vitest'
import { POST } from '@/app/api/agenda/route'

const mockProfissionalFindFirst = vi.fn()
const mockServicoFindFirst = vi.fn()
const mockClienteFindFirst = vi.fn()
const mockClienteCreate = vi.fn()
const mockTransaction = vi.fn()
const mockAgendamentoFindMany = vi.fn()
const mockAgendamentoCreate = vi.fn()
const mockAgendamentoAdicionalCreate = vi.fn()

const tx = {
  cliente: {
    findFirst: (...args: unknown[]) => mockClienteFindFirst(...args),
    create: (...args: unknown[]) => mockClienteCreate(...args),
  },
  agendamento: {
    findMany: (...args: unknown[]) => mockAgendamentoFindMany(...args),
    create: (...args: unknown[]) => mockAgendamentoCreate(...args),
  },
  agendamentoAdicional: {
    create: (...args: unknown[]) => mockAgendamentoAdicionalCreate(...args),
  },
}

vi.mock('@/lib/db', () => ({
  db: {
    profissional: {
      findFirst: (...args: unknown[]) => mockProfissionalFindFirst(...args),
    },
    servico: {
      findFirst: (...args: unknown[]) => mockServicoFindFirst(...args),
    },
    cliente: {
      findFirst: (...args: unknown[]) => mockClienteFindFirst(...args),
      create: (...args: unknown[]) => mockClienteCreate(...args),
    },
    $transaction: (...args: unknown[]) => mockTransaction(...args),
  },
}))

function request(body: Record<string, unknown>) {
  return new Request('http://localhost:3000/api/agenda', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-salon-id': 'salon-1',
      'x-user-id': 'user-gestor-1',
      'x-user-role': 'gestor',
    },
    body: JSON.stringify({
      profissionalId: 'prof-1',
      servicoId: 'serv-1',
      dataHora: '2026-07-30T10:00:00',
      ...body,
    }),
  })
}

function expectNoSchedulingMutations(expectTransaction = true) {
  expect(mockClienteCreate).not.toHaveBeenCalled()
  if (expectTransaction) expect(mockTransaction).toHaveBeenCalledTimes(1)
  else expect(mockTransaction).not.toHaveBeenCalled()
  expect(mockAgendamentoCreate).not.toHaveBeenCalled()
  expect(mockAgendamentoAdicionalCreate).not.toHaveBeenCalled()
}

describe('POST /api/agenda cliente tenant ownership', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockProfissionalFindFirst.mockResolvedValue({
      id: 'prof-1',
      salonId: 'salon-1',
      ativo: true,
    })
    mockServicoFindFirst.mockResolvedValue({
      id: 'serv-1',
      salonId: 'salon-1',
      nome: 'Corte',
      precoBase: 80,
      duracaoMinutos: 60,
      ativo: true,
      upsells: [],
    })
    mockAgendamentoFindMany.mockResolvedValue([])
    mockAgendamentoCreate.mockResolvedValue({
      id: 'ag-1',
      cliente: { nome: 'Cliente' },
      profissional: { nome: 'Profissional' },
      servico: { nome: 'Corte', precoBase: 80 },
    })
    mockTransaction.mockImplementation(
      async (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx),
    )
  })

  it('usa clienteId ativo do tenant e preserva resposta 201', async () => {
    mockClienteFindFirst.mockResolvedValue({
      id: 'cliente-1',
      salonId: 'salon-1',
      nome: 'Cliente',
      ativo: true,
    })

    const response = await POST(request({ clienteId: 'cliente-1' }))

    expect(response.status).toBe(201)
    expect(mockClienteFindFirst).toHaveBeenCalledWith({
      where: { id: 'cliente-1', salonId: 'salon-1', ativo: true },
    })
    expect(mockClienteCreate).not.toHaveBeenCalled()
    expect(mockAgendamentoCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        salonId: 'salon-1',
        clienteId: 'cliente-1',
      }),
    }))
    expect(await response.json()).toEqual({
      id: 'ag-1',
      horario: '10:00',
      cliente: 'Cliente',
      profissional: 'Profissional',
      servico: 'Corte',
      upsells: [],
      status: 'agendado',
      preco: 80,
      duracaoTotal: 60,
    })
  })

  it('retorna 404 generico para clienteId inexistente sem mutacoes', async () => {
    mockClienteFindFirst.mockResolvedValue(null)

    const response = await POST(request({ clienteId: 'cliente-inexistente' }))

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ erro: 'Cliente nao encontrado' })
    expect(mockClienteFindFirst).toHaveBeenCalledWith({
      where: { id: 'cliente-inexistente', salonId: 'salon-1', ativo: true },
    })
    expectNoSchedulingMutations()
  })

  it('retorna o mesmo 404 para clienteId de outro tenant sem mutacoes', async () => {
    mockClienteFindFirst.mockResolvedValue(null)

    const response = await POST(request({ clienteId: 'cliente-outro-tenant' }))

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ erro: 'Cliente nao encontrado' })
    expect(mockClienteFindFirst).toHaveBeenCalledWith({
      where: { id: 'cliente-outro-tenant', salonId: 'salon-1', ativo: true },
    })
    expectNoSchedulingMutations()
  })

  it('cria clienteNome no tenant quando clienteId nao foi informado', async () => {
    mockClienteCreate.mockResolvedValue({
      id: 'cliente-novo',
      salonId: 'salon-1',
      nome: 'Cliente',
      ativo: true,
    })

    const response = await POST(request({
      clienteNome: 'Cliente',
      clienteTelefone: '11999999999',
    }))

    expect(response.status).toBe(201)
    expect(mockClienteFindFirst).not.toHaveBeenCalled()
    expect(mockClienteCreate).toHaveBeenCalledWith({
      data: {
        salonId: 'salon-1',
        nome: 'Cliente',
        telefone: '11999999999',
        ativo: true,
      },
    })
    expect(mockAgendamentoCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ clienteId: 'cliente-novo' }),
    }))
  })

  it('retorna 400 sem clienteId e clienteNome e nao cria dados', async () => {
    const response = await POST(request({}))

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      erro: 'clienteId ou clienteNome sao obrigatorios',
    })
    expect(mockClienteFindFirst).not.toHaveBeenCalled()
    expectNoSchedulingMutations(false)
  })
})
