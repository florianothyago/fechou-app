import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PUT as cancelar } from '@/app/api/agenda/cancelar/route'
import { PUT as noShow } from '@/app/api/agenda/no-show/route'

const mockFindFirst = vi.fn()
const mockUpdateMany = vi.fn()

vi.mock('@/lib/db', () => ({
  db: {
    agendamento: {
      findFirst: (...args: unknown[]) => mockFindFirst(...args),
      updateMany: (...args: unknown[]) => mockUpdateMany(...args),
    },
  },
}))

function request(path: string) {
  return new Request(`http://localhost:3000${path}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'x-salon-id': 'salon-1',
      'x-user-id': 'user-gestor-1',
      'x-user-role': 'gestor',
    },
    body: JSON.stringify({ agendamentoId: 'ag-1' }),
  })
}

describe('transicoes condicionais de status da agenda', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockFindFirst.mockResolvedValue({ id: 'ag-1', salonId: 'salon-1', profissionalId: 'prof-1', status: 'agendado' })
    mockUpdateMany.mockResolvedValue({ count: 0 })
  })

  it('cancelamento nao sobrescreve uma mudanca concorrente de status', async () => {
    const response = await cancelar(request('/api/agenda/cancelar'))

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ erro: 'Agendamento nao esta mais agendado' })
    expect(mockUpdateMany).toHaveBeenCalledWith({
      where: { id: 'ag-1', salonId: 'salon-1', status: 'agendado' },
      data: { status: 'cancelado' },
    })
  })

  it('no-show nao sobrescreve uma mudanca concorrente de status', async () => {
    const response = await noShow(request('/api/agenda/no-show'))

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ erro: 'Agendamento nao esta mais agendado' })
    expect(mockUpdateMany).toHaveBeenCalledWith({
      where: { id: 'ag-1', salonId: 'salon-1', status: 'agendado' },
      data: { status: 'nao_compareceu' },
    })
  })
})
