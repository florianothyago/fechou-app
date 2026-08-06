import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GET as getAgendaPublica } from '@/app/api/agenda/publica/route'
import { GET as getAgendar, POST as postAgendar } from '@/app/api/agendar/[slug]/route'

const salonFindUnique = vi.fn()
const profissionalFindMany = vi.fn()
const profissionalFindFirst = vi.fn()
const servicoFindMany = vi.fn()
const servicoFindFirst = vi.fn()
const clienteCreate = vi.fn()
const transaction = vi.fn()
const agendamentoFindMany = vi.fn()
const agendamentoCreate = vi.fn()
const agendamentoAdicionalCreate = vi.fn()

vi.mock('@/lib/db', () => ({
  db: {
    salon: { findUnique: (...args: unknown[]) => salonFindUnique(...args) },
    profissional: {
      findMany: (...args: unknown[]) => profissionalFindMany(...args),
      findFirst: (...args: unknown[]) => profissionalFindFirst(...args),
    },
    servico: {
      findMany: (...args: unknown[]) => servicoFindMany(...args),
      findFirst: (...args: unknown[]) => servicoFindFirst(...args),
    },
    cliente: { create: (...args: unknown[]) => clienteCreate(...args) },
    $transaction: (...args: unknown[]) => transaction(...args),
  },
}))

const salon = {
  id: 'salon-1',
  nome: 'Salao Teste',
  slug: 'salao-teste',
  horaAbertura: 480,
  horaFechamento: 1080,
}

const adicionalAtivo = {
  id: 'adicional-ativo',
  nome: 'Hidratacao',
  preco: 25,
  duracaoMinutos: 15,
  ativo: true,
}

const adicionalInativo = {
  id: 'adicional-inativo',
  nome: 'Adicional desativado',
  preco: 10,
  duracaoMinutos: 10,
  ativo: false,
}

const servicoComAdicionalAtivo = {
  id: 'servico-1',
  nome: 'Corte',
  precoBase: 80,
  duracaoMinutos: 60,
  upsells: [{ adicionalId: adicionalAtivo.id, adicional: adicionalAtivo }],
}

const filtroAdicionalAtivo = expect.objectContaining({
  upsells: expect.objectContaining({
    where: { adicional: { is: { salonId: salon.id, ativo: true } } },
  }),
})

describe('adicionais no agendamento publico', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    salonFindUnique.mockResolvedValue(salon)
    profissionalFindMany.mockResolvedValue([])
    servicoFindMany.mockResolvedValue([servicoComAdicionalAtivo])
  })

  it.each([
    ['GET /api/agenda/publica', () => getAgendaPublica(new Request('http://localhost/api/agenda/publica?slug=salao-teste'))],
    ['GET /api/agendar/[slug]', () => getAgendar(
      new Request('http://localhost/api/agendar/salao-teste'),
      { params: Promise.resolve({ slug: 'salao-teste' }) },
    )],
  ])('%s retorna o adicional ativo e filtra o inativo na consulta', async (_name, callRoute) => {
    const response = await callRoute()
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.servicos[0].upsells).toEqual([{
      id: adicionalAtivo.id,
      nome: adicionalAtivo.nome,
      preco: adicionalAtivo.preco,
      duracaoMinutos: adicionalAtivo.duracaoMinutos,
    }])
    expect(servicoFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { salonId: salon.id, ativo: true },
      include: filtroAdicionalAtivo,
    }))
    expect(profissionalFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { salonId: salon.id, ativo: true },
    }))
  })

  it('POST persiste adicional ativo e ignora adicional inativo', async () => {
    profissionalFindFirst.mockResolvedValue({ id: 'profissional-1', ativo: true })
    servicoFindFirst.mockResolvedValue(servicoComAdicionalAtivo)
    clienteCreate.mockResolvedValue({ id: 'cliente-1' })
    agendamentoFindMany.mockResolvedValue([])
    agendamentoCreate.mockResolvedValue({
      id: 'agendamento-1',
      cliente: { nome: 'Cliente' },
      profissional: { nome: 'Profissional' },
      servico: { nome: 'Corte' },
    })
    agendamentoAdicionalCreate.mockResolvedValue({ id: 'vinculo-1' })
    transaction.mockImplementation(async (callback: (tx: unknown) => Promise<unknown>) => callback({
      cliente: {
        create: (...args: unknown[]) => clienteCreate(...args),
      },
      agendamento: {
        findMany: (...args: unknown[]) => agendamentoFindMany(...args),
        create: (...args: unknown[]) => agendamentoCreate(...args),
      },
      agendamentoAdicional: {
        create: (...args: unknown[]) => agendamentoAdicionalCreate(...args),
      },
    }))

    const response = await postAgendar(new Request('http://localhost/api/agendar/salao-teste', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        profissionalId: 'profissional-1',
        servicoId: 'servico-1',
        dataHora: '2026-07-22T10:00:00',
        clienteNome: 'Cliente',
        upsellIds: [adicionalAtivo.id, adicionalInativo.id],
      }),
    }), { params: Promise.resolve({ slug: 'salao-teste' }) })

    expect(response.status).toBe(201)
    expect(servicoFindFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'servico-1', salonId: salon.id, ativo: true },
      include: filtroAdicionalAtivo,
    }))
    expect(profissionalFindFirst).toHaveBeenCalledWith({
      where: { id: 'profissional-1', salonId: salon.id, ativo: true },
    })
    expect(agendamentoAdicionalCreate).toHaveBeenCalledTimes(1)
    expect(agendamentoAdicionalCreate).toHaveBeenCalledWith({
      data: {
        agendamentoId: 'agendamento-1',
        adicionalId: adicionalAtivo.id,
        profissionalId: 'profissional-1',
      },
    })
  })
})
