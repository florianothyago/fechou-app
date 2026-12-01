import { comPrazo, PrazoExcedido } from '@/shared/runtime/prazo'

type ResumoJob = { falhas: number } & Record<string, unknown>
type Trabalho = (signal: AbortSignal) => Promise<ResumoJob>

export async function executarJob(
  job: string,
  trabalho: Trabalho,
  desconectar: () => Promise<void>,
  prazo = Number(process.env.FECHOU_OPERATION_TIMEOUT_MS ?? 300_000),
) {
  const controller = new AbortController()
  let codigo = 0
  let forcarSaida = false
  try {
    if (!Number.isSafeInteger(prazo) || prazo < 1 || prazo > 2_147_483_647) {
      throw new RangeError('FECHOU_OPERATION_TIMEOUT_MS inválido')
    }
    const resumo = await comPrazo(trabalho(controller.signal), prazo)
    console.log(JSON.stringify({ job, ...resumo }))
    codigo = resumo.falhas > 0 ? 1 : 0
  } catch (error) {
    controller.abort()
    forcarSaida = error instanceof PrazoExcedido
    console.error(JSON.stringify({ job, falhas: 1, motivo: forcarSaida ? 'timeout' : 'execution_failed' }))
    codigo = 1
  }
  try {
    await comPrazo(desconectar(), 2500)
  } catch {
    console.error(JSON.stringify({ job, falhas: 1, motivo: 'disconnect_failed' }))
    codigo = 1
    forcarSaida = true
  }
  return { codigo, forcarSaida }
}

export async function sairJob(job: string, trabalho: Trabalho, desconectar: () => Promise<void>) {
  const resultado = await executarJob(job, trabalho, desconectar)
  process.exitCode = resultado.codigo
  if (resultado.forcarSaida) process.exit(resultado.codigo)
}

export async function processarPorSalao(
  signal: AbortSignal,
  listar: () => Promise<{ id: string }[]>,
  processar: (id: string) => Promise<{ quantidade: number; motivo?: 'desabilitado' | 'antes_das_9h' | 'modelo_desabilitado' }>,
) {
  const saloes = await listar()
  let sucessos = 0
  let falhas = 0
  let processados = 0
  const pulados: Record<string, number> = {}
  for (const { id } of saloes) {
    signal.throwIfAborted()
    try {
      const { quantidade, motivo } = await processar(id)
      sucessos++
      processados += quantidade
      if (motivo) pulados[motivo] = (pulados[motivo] ?? 0) + 1
    } catch {
      falhas++
    }
  }
  return { saloes: saloes.length, sucessos, falhas, processados, pulados }
}
