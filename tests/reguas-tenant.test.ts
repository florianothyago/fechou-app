import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DELETE, PUT } from '@/app/api/reguas/route'

const mockServicoFindFirst = vi.fn()
const mockServicoUpdate = vi.fn()
const mockServicoDelete = vi.fn()
const mockAdicionalFindFirst = vi.fn()
const mockAdicionalUpdate = vi.fn()
const mockAdicionalDelete = vi.fn()

vi.mock('@/shared/serializable-retry/with-serializable-tx', () => ({withSerializableTx:(client:any,fn:(tx:any)=>unknown)=>fn(client)}))

vi.mock('@/lib/db', () => ({
  db: {
    reguaComissao: {
      findFirst: (...args: unknown[]) => mockServicoFindFirst(...args),
      update: (...args: unknown[]) => mockServicoUpdate(...args),
      delete: (...args: unknown[]) => mockServicoDelete(...args),
    },
    reguaComissaoAdicional: {
      findFirst: (...args: unknown[]) => mockAdicionalFindFirst(...args),
      update: (...args: unknown[]) => mockAdicionalUpdate(...args),
      delete: (...args: unknown[]) => mockAdicionalDelete(...args),
    },
  },
}))

function putRequest(tipo: 'servico' | 'adicional', withSalon = true) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (withSalon) {
    headers['x-salon-id'] = 'salon-1'
    headers['x-user-id'] = 'user-gestor-1'
    headers['x-user-role'] = 'gestor'
  }

  return new Request('http://localhost:3000/api/reguas', {
    method: 'PUT',
    headers,
    body: JSON.stringify({ id: `regua-${tipo}`, tipo, nome: 'Atualizada' }),
  })
}

function deleteRequest(tipo: 'servico' | 'adicional', withSalon = true) {
  const headers: Record<string, string> = {}
  if (withSalon) {
    headers['x-salon-id'] = 'salon-1'
    headers['x-user-id'] = 'user-gestor-1'
    headers['x-user-role'] = 'gestor'
  }

  return new Request(
    `http://localhost:3000/api/reguas?id=regua-${tipo}&tipo=${tipo}`,
    { method: 'DELETE', headers },
  )
}

const reguaServico = {
  id: 'regua-servico',
  nome: 'Atualizada',
  percentualA: 20,
  percentualB: 20,
  percentualC: 60,
}

const reguaAdicional = {
  id: 'regua-adicional',
  nome: 'Atualizada',
  percentualA: 30,
  percentualB: 10,
  percentualC: 60,
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('PUT /api/reguas tenant ownership', () => {
  it('retorna 401 sem salonId e nao consulta nem altera regua', async () => {
    const response = await PUT(putRequest('servico', false))

    expect(response.status).toBe(401)
    expect(mockServicoFindFirst).not.toHaveBeenCalled()
    expect(mockServicoUpdate).not.toHaveBeenCalled()
  })

  it('atualiza regua de servico pertencente ao tenant', async () => {
    mockServicoFindFirst.mockResolvedValue(reguaServico)
    mockServicoUpdate.mockResolvedValue(reguaServico)

    const response = await PUT(putRequest('servico'))

    expect(response.status).toBe(200)
    expect(mockServicoFindFirst).toHaveBeenCalledWith({
      where: { id: 'regua-servico', OR:[{salonId:'salon-1'},{servico:{salonId:'salon-1'}}] },
    })
    expect(mockServicoUpdate).toHaveBeenCalledWith({
      where: { id: 'regua-servico' },
      data: { nome: 'Atualizada' },
    })
    expect(await response.json()).toEqual({ ...reguaServico, tipo: 'servico' })
  })

  it('retorna 404 e nao atualiza regua de servico de outro tenant', async () => {
    mockServicoFindFirst.mockResolvedValue(null)

    const response = await PUT(putRequest('servico'))

    expect(response.status).toBe(404)
    expect(await response.json()).toMatchObject({ erro: 'Regua nao encontrada' })
    expect(mockServicoUpdate).not.toHaveBeenCalled()
  })

  it('atualiza regua adicional pertencente ao tenant', async () => {
    mockAdicionalFindFirst.mockResolvedValue(reguaAdicional)
    mockAdicionalUpdate.mockResolvedValue(reguaAdicional)

    const response = await PUT(putRequest('adicional'))

    expect(response.status).toBe(200)
    expect(mockAdicionalFindFirst).toHaveBeenCalledWith({
      where: { id: 'regua-adicional', adicional: { salonId: 'salon-1' } },
    })
    expect(mockAdicionalUpdate).toHaveBeenCalledWith({
      where: { id: 'regua-adicional' },
      data: { nome: 'Atualizada' },
    })
    expect(await response.json()).toEqual({ ...reguaAdicional, tipo: 'adicional' })
  })

  it('retorna 404 e nao atualiza regua adicional de outro tenant', async () => {
    mockAdicionalFindFirst.mockResolvedValue(null)

    const response = await PUT(putRequest('adicional'))

    expect(response.status).toBe(404)
    expect(await response.json()).toMatchObject({ erro: 'Regua nao encontrada' })
    expect(mockAdicionalUpdate).not.toHaveBeenCalled()
  })
})

describe('DELETE /api/reguas tenant ownership', () => {
  it('retorna 401 sem salonId e nao consulta nem exclui regua', async () => {
    const response = await DELETE(deleteRequest('servico', false))

    expect(response.status).toBe(401)
    expect(mockServicoFindFirst).not.toHaveBeenCalled()
    expect(mockServicoDelete).not.toHaveBeenCalled()
  })

  it('exclui regua de servico pertencente ao tenant', async () => {
    mockServicoFindFirst.mockResolvedValue(reguaServico)
    mockServicoDelete.mockResolvedValue(reguaServico)

    const response = await DELETE(deleteRequest('servico'))

    expect(response.status).toBe(200)
    expect(mockServicoFindFirst).toHaveBeenCalledWith({
      where: { id: 'regua-servico', OR:[{salonId:'salon-1'},{servico:{salonId:'salon-1'}}] },
    })
    expect(mockServicoDelete).toHaveBeenCalledWith({ where: { id: 'regua-servico' } })
    expect(await response.json()).toEqual({ ok: true })
  })

  it('retorna 404 e nao exclui regua de servico de outro tenant', async () => {
    mockServicoFindFirst.mockResolvedValue(null)

    const response = await DELETE(deleteRequest('servico'))

    expect(response.status).toBe(404)
    expect(await response.json()).toMatchObject({ erro: 'Regua nao encontrada' })
    expect(mockServicoDelete).not.toHaveBeenCalled()
  })

  it('exclui regua adicional pertencente ao tenant', async () => {
    mockAdicionalFindFirst.mockResolvedValue(reguaAdicional)
    mockAdicionalDelete.mockResolvedValue(reguaAdicional)

    const response = await DELETE(deleteRequest('adicional'))

    expect(response.status).toBe(200)
    expect(mockAdicionalFindFirst).toHaveBeenCalledWith({
      where: { id: 'regua-adicional', adicional: { salonId: 'salon-1' } },
    })
    expect(mockAdicionalDelete).toHaveBeenCalledWith({ where: { id: 'regua-adicional' } })
    expect(await response.json()).toEqual({ ok: true })
  })

  it('retorna 404 e nao exclui regua adicional de outro tenant', async () => {
    mockAdicionalFindFirst.mockResolvedValue(null)

    const response = await DELETE(deleteRequest('adicional'))

    expect(response.status).toBe(404)
    expect(await response.json()).toMatchObject({ erro: 'Regua nao encontrada' })
    expect(mockAdicionalDelete).not.toHaveBeenCalled()
  })
})
