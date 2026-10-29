export { QueryProvider } from './query-provider'
export {
  getQueryClient,
  makeQueryClient,
  retryDeLeitura,
  STALE_TIME_CADASTRO_MS,
  STALE_TIME_PADRAO_MS,
} from './query-client'
export { qk } from './query-keys'
export type { ChaveDoSalao, ParametroDeChave, RecursoDeChave } from './query-keys'
export { manterDadoDoMesmoRecurso } from './keep-previous'
export { toReadState } from './to-read-state'
export type { QueryResultLike } from './to-read-state'
