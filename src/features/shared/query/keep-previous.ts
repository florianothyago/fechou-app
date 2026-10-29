import type { QueryKey } from '@tanstack/react-query'

/**
 * `placeholderData` para trocar dia/período mantendo o dado anterior na tela (cartão, regra 5).
 * Diferente do `keepPreviousData` puro, só reaproveita dado do MESMO salão, domínio e recurso:
 * ao trocar de salão ou de tela, nunca mostra números de outro contexto.
 */
export function manterDadoDoMesmoRecurso<T>(novaChave: QueryKey) {
  return (anterior: T | undefined, consultaAnterior?: { queryKey: QueryKey }): T | undefined => {
    if (anterior === undefined || !consultaAnterior) return undefined
    for (let i = 0; i < 3; i += 1) {
      if (novaChave[i] !== consultaAnterior.queryKey[i]) return undefined
    }
    return anterior
  }
}
