import { afterEach, expect, it, vi } from 'vitest'
import { executarJob, processarPorSalao } from '../scripts/operational-job'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('continua nos demais salões e devolve código 1 sem vazar detalhes do erro', async () => {
  const out = vi.spyOn(console, 'log').mockImplementation(() => {})
  const desconectar = vi.fn(async () => {})
  const listar = async () => [{ id: 'primeiro' }, { id: 'segundo' }]
  const processar = vi.fn().mockRejectedValueOnce(new Error('dado privado')).mockResolvedValueOnce({
    quantidade: 0, motivo: 'antes_das_9h',
  })
  const status = await executarJob('aniversarios', signal => processarPorSalao(signal, listar, processar), desconectar)
  expect(status).toEqual({ codigo: 1, forcarSaida: false })
  expect(processar.mock.calls).toEqual([['primeiro'], ['segundo']])
  expect(desconectar).toHaveBeenCalledOnce()
  expect(JSON.parse(out.mock.calls[0][0])).toEqual({
    job: 'aniversarios', saloes: 2, sucessos: 1, falhas: 1, processados: 0, pulados: { antes_das_9h: 1 },
  })
})

it('aborta no prazo, desconecta e sinaliza saída forçada se o trabalho travar', async () => {
  vi.useFakeTimers()
  const stderr = vi.spyOn(console, 'error').mockImplementation(() => {})
  const desconectar = vi.fn(async () => {})
  const stop = vi.fn()
  const result = executarJob('expurgo', signal => {
    signal.addEventListener('abort', stop)
    return new Promise(() => {})
  }, desconectar, 10)
  await vi.advanceTimersByTimeAsync(10)
  expect(await result).toEqual({ codigo: 1, forcarSaida: true })
  expect(stop).toHaveBeenCalledOnce()
  expect(desconectar).toHaveBeenCalledOnce()
  expect(JSON.parse(stderr.mock.calls[0][0])).toEqual({ job: 'expurgo', falhas: 1, motivo: 'timeout' })
})
