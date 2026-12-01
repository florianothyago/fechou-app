import { comPrazo, PrazoExcedido } from './prazo'

export function criarCoordenadorDeEncerramento() {
  const controller = new AbortController()
  const streams = new Set<() => void>()
  const emCurso = new Set<Promise<unknown>>()
  let encerramento: Promise<void> | undefined

  return {
    signal: controller.signal,
    registrarStream(fechar: () => void) {
      streams.add(fechar)
    },
    retirarStream(fechar: () => void) {
      streams.delete(fechar)
    },
    acompanhar<T>(trabalho: Promise<T>): Promise<T> {
      emCurso.add(trabalho)
      const remover = () => { emCurso.delete(trabalho) }
      void trabalho.then(remover, remover)
      return trabalho
    },
    aguardar: () => encerramento,
    encerrar(desconectar: () => Promise<void>): Promise<void> {
      if (encerramento) return encerramento
      controller.abort()
      for (const fechar of streams) fechar()
      encerramento = (async () => {
        if (emCurso.size > 0) {
          try {
            await comPrazo(Promise.allSettled(emCurso), 1500)
          } catch {
            console.error({ event: 'sse_query_drain_timeout' })
          }
        }
        try {
          await comPrazo(desconectar(), 2500)
          console.info({ event: 'prisma_disconnected' })
        } catch (error) {
          console.error({ event: 'prisma_disconnect_failed', reason: error instanceof PrazoExcedido ? 'timeout' : 'error' })
        }
      })()
      return encerramento
    },
  }
}

const globalRuntime = globalThis as typeof globalThis & {
  fechouShutdown?: ReturnType<typeof criarCoordenadorDeEncerramento>
  fechouShutdownListeners?: boolean
}

export const encerramentoServidor = globalRuntime.fechouShutdown ??= criarCoordenadorDeEncerramento()

export function registrarEncerramentoServidor(desconectar: () => Promise<void>) {
  if (globalRuntime.fechouShutdownListeners) return
  globalRuntime.fechouShutdownListeners = true
  const encerrar = () => { void encerramentoServidor.encerrar(desconectar) }
  process.prependOnceListener('SIGINT', encerrar)
  process.prependOnceListener('SIGTERM', encerrar)
}
