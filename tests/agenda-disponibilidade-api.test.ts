import { GET } from '@/app/api/agenda/disponibilidade/route'
import { beforeEach,describe,expect,it,vi } from 'vitest'

const salonFindUnique = vi.fn()
const profissionalFindFirst = vi.fn()
const agendamentoFindMany = vi.fn()

vi.mock('@/lib/db', () => ({
  db: {
    salon: { findUnique: (...args: unknown[]) => salonFindUnique(...args) },
    profissional: { findFirst: (...args: unknown[]) => profissionalFindFirst(...args) },
    agendamento: { findMany: (...args: unknown[]) => agendamentoFindMany(...args) },
  },
}))

function get(query: string, headers: Record<string, string> = {}) {
  return GET(new Request(`http://localhost/api/agenda/disponibilidade?${query}`, { headers }))
}

describe('GET disponibilidade publica', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    salonFindUnique.mockResolvedValue({ id: 'salon-correto', slug: 'studio', horaAbertura: 480, horaFechamento: 600 })
    profissionalFindFirst.mockResolvedValue({ id: 'prof-1' })
    agendamentoFindMany.mockResolvedValue([])
  })

  it('resolve o tenant pelo slug e ignora header de tenant recebido', async () => {
    const response = await get('slug=studio&profissionalId=prof-1&data=2026-07-21&duracaoServico=60', { 'x-salon-id': 'forjado' })
    expect(response.status).toBe(200)
    expect(salonFindUnique).toHaveBeenCalledWith({ where: { slug: 'studio' } })
    expect(profissionalFindFirst).toHaveBeenCalledWith({
      where: { id: 'prof-1', salonId: 'salon-correto', ativo: true }, select: expect.objectContaining({ id: true }),
    })
    expect(agendamentoFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ salonId: 'salon-correto', profissionalId: 'prof-1' }),
    }))
  })

  it('exige slug e rejeita profissional fora do tenant', async () => {
    expect((await get('profissionalId=prof-1&data=2026-07-21&duracaoServico=60')).status).toBe(400)
    profissionalFindFirst.mockResolvedValue(null)
    expect((await get('slug=studio&profissionalId=outro&data=2026-07-21&duracaoServico=60')).status).toBe(404)
    expect(agendamentoFindMany).not.toHaveBeenCalled()
  })

  it('rejeita duracao e datas invalidas', async () => {
    expect((await get('slug=studio&profissionalId=prof-1&data=2026-02-30&duracaoServico=60')).status).toBe(400)
    expect((await get('slug=studio&profissionalId=prof-1&data=2026-07-21&duracaoServico=0')).status).toBe(400)
  })
})
