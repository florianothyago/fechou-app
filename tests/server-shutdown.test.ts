import { afterEach, expect, it, vi } from 'vitest'
import { abrirCanalAoVivo } from '@/shared/live'
import { criarCoordenadorDeEncerramento } from '@/shared/runtime/shutdown'

vi.mock('@/shared/db/client', () => ({ db: {} }))
vi.mock('@/shared/http/session-revocation', () => ({ sessaoRevogada: () => new Promise(() => {}) }))

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('fecha streams ativos antes de desconectar uma única vez e limita o tempo de espera', async () => {
  vi.useFakeTimers()
  const stdout = vi.spyOn(console, 'info').mockImplementation(() => {})
  const stderr = vi.spyOn(console, 'error').mockImplementation(() => {})
  const shutdown = criarCoordenadorDeEncerramento()
  const ctx = { role: 'gestor', userId: 'gestora', salonId: 'salao', profissionalId: null } as const
  const abrir = () => abrirCanalAoVivo(ctx, null, new AbortController().signal, { ...ctx, email: '' }, shutdown).getReader()
  const leitores = [abrir(), abrir()]
  for (const leitor of leitores) await leitor.read()

  const disconnect = vi.fn(() => new Promise<void>(() => {}))
  const encerrando = shutdown.encerrar(disconnect)
  expect(shutdown.encerrar(disconnect)).toBe(encerrando)
  for (const leitor of leitores) expect((await leitor.read()).done).toBe(true)
  expect(stdout.mock.calls).toEqual([
    [{ event: 'sse_closed', reason: 'shutdown' }],
    [{ event: 'sse_closed', reason: 'shutdown' }],
  ])
  expect(disconnect).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(4000)
  await encerrando
  expect(disconnect).toHaveBeenCalledOnce()
  expect(stderr).toHaveBeenCalledWith({ event: 'prisma_disconnect_failed', reason: 'timeout' })
})
