/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createFinanceReadController, refreshBalancesAfterPayment } from './finance-read-controller'
import { loadBalances } from './financial-client'

const balances = { profissionais: [], totalGeral: 0 }
const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

afterEach(() => vi.unstubAllGlobals())

describe('leituras financeiras', () => {
  it.each([401, 403, 500])('preserva erro HTTP %s sem criar saldo vazio', async status => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ profissionais: [], totalGeral: 0 }, status)))
    await expect(loadBalances()).rejects.toMatchObject({ kind: status === 401 ? 'unauthenticated' : status === 403 ? 'forbidden' : 'server' })
  })

  it('rejeita JSON e campos monetários inválidos', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{', { status: 200 })))
    await expect(loadBalances()).rejects.toMatchObject({ kind: 'invalid-response' })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ profissionais: [], totalGeral: Number.NaN })))
    await expect(loadBalances()).rejects.toMatchObject({ kind: 'invalid-response' })
  })

  it('preserva o último valor após falha de refresh e recupera no retry', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(balances).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ profissionais: [], totalGeral: 12 })
    let state: any
    const read = createFinanceReadController(fetcher, value => { state = value }, () => new Date('2026-10-27T12:00:00Z'))
    await read.refresh()
    expect(state).toMatchObject({ status: 'ready', value: balances })
    await read.refresh()
    expect(state).toMatchObject({ status: 'stale', value: balances, error: { message: 'offline' } })
    await read.refresh()
    expect(state).toMatchObject({ status: 'ready', value: { profissionais: [], totalGeral: 12 } })
  })

  it('não fabrica zero na primeira falha e ignora resposta atrasada', async () => {
    let rejectFirst!: (reason: unknown) => void
    let resolveSecond!: (value: { profissionais: never[]; totalGeral: number }) => void
    const fetcher = vi.fn().mockImplementationOnce(() => new Promise((_, reject) => { rejectFirst = reject }))
      .mockImplementationOnce(() => new Promise(resolve => { resolveSecond = resolve }))
    let state: any
    const read = createFinanceReadController(fetcher, value => { state = value })
    const first = read.refresh()
    const second = read.refresh()
    resolveSecond({ profissionais: [], totalGeral: 8 })
    await second
    rejectFirst(new Error('offline'))
    await first
    expect(state).toMatchObject({ status: 'ready', value: { totalGeral: 8 } })
  })

  it('offline inicial fica em erro sem valor', async () => {
    const fetcher = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    let state: any
    const read = createFinanceReadController(fetcher, value => { state = value })
    await read.refresh()
    expect(state.status).toBe('error')
    expect('value' in state).toBe(false)
  })

  it('propaga falha da leitura pós-repasse para preservar o recibo confirmado com aviso', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(balances).mockRejectedValueOnce(new Error('offline'))
    const read = createFinanceReadController<{ profissionais: never[]; totalGeral: number }>(fetcher, () => {})
    await read.refresh()
    await expect(refreshBalancesAfterPayment(read)).rejects.toThrow('offline')
    expect(read.state.status).toBe('stale')
  })
})
