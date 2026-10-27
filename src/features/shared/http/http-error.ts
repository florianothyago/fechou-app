export type HttpErrorKind =
  | 'unauthenticated'
  | 'forbidden'
  | 'validation'
  | 'conflict'
  | 'rate-limited'
  | 'not-found'
  | 'server'
  | 'network'
  | 'aborted'
  | 'invalid-response'
  | 'http'

const SAFE_MESSAGES: Record<HttpErrorKind, string> = {
  unauthenticated: 'A sessão expirou. Entre novamente para continuar.',
  forbidden: 'Você não tem permissão para esta ação.',
  validation: 'Os dados enviados não foram aceitos.',
  conflict: 'O estado atual impede esta ação.',
  'rate-limited': 'Muitas tentativas. Aguarde um pouco e tente novamente.',
  'not-found': 'O recurso solicitado não foi encontrado.',
  server: 'O servidor não conseguiu concluir a solicitação.',
  network: 'Não foi possível conectar ao servidor.',
  aborted: 'A solicitação foi cancelada.',
  'invalid-response': 'O servidor retornou uma resposta inválida.',
  http: 'A solicitação não foi aceita pelo servidor.',
}

/** Erro de transporte seguro para exibição; nunca guarda corpo, headers ou URL. */
export class HttpError extends Error {
  readonly name = 'HttpError'

  constructor(
    readonly kind: HttpErrorKind,
    readonly status?: number,
  ) {
    super(SAFE_MESSAGES[kind])
    Object.setPrototypeOf(this, new.target.prototype)
  }
}

export function httpErrorForStatus(status: number): HttpError {
  if (status === 401) return new HttpError('unauthenticated', status)
  if (status === 403) return new HttpError('forbidden', status)
  if (status === 400 || status === 422) return new HttpError('validation', status)
  if (status === 409) return new HttpError('conflict', status)
  if (status === 429) return new HttpError('rate-limited', status)
  if (status === 404) return new HttpError('not-found', status)
  if (status >= 500) return new HttpError('server', status)
  return new HttpError('http', status)
}
