import { HttpError, httpErrorForStatus } from './http-error'

export type JsonDecoder<T> = (input: unknown) => T

/**
 * Faz uma solicitação JSON e valida seu corpo antes de retornar sucesso.
 * Detalhes do corpo de erro e dos headers nunca são guardados em HttpError.
 */
export async function requestJson<T>(
  path: string,
  decode: JsonDecoder<T>,
  options: RequestInit = {},
): Promise<T> {
  let response: Response
  try {
    const headers = new Headers(options.headers)
    if (!headers.has('Accept')) headers.set('Accept', 'application/json')
    response = await fetch(path, {
      ...options,
      headers,
    })
  } catch (error) {
    if (options.signal?.aborted || isAbortError(error)) {
      throw new HttpError('aborted')
    }
    throw new HttpError('network')
  }

  if (!response.ok) throw httpErrorForStatus(response.status)

  let payload: unknown
  try {
    payload = await response.json()
  } catch (error) {
    if (options.signal?.aborted || isAbortError(error)) {
      throw new HttpError('aborted')
    }
    throw new HttpError('invalid-response', response.status)
  }

  try {
    return decode(payload)
  } catch {
    throw new HttpError('invalid-response', response.status)
  }
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}

export { HttpError } from './http-error'
export type { HttpErrorKind } from './http-error'
