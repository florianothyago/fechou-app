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

  // Public write/active-extra validation moved to tests/integration/agenda.test.ts.
})
