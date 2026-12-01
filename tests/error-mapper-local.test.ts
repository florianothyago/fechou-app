import { expect, it, vi } from 'vitest'
import { errorToHttpResponse } from '@/shared/http/error-mapper'

it('registra somente tipo seguro e código do erro 500 localmente', () => {
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    const error = new TypeError('senha e telefone fictícios')
    expect(errorToHttpResponse(error).status).toBe(500)
    expect(consoleError).toHaveBeenCalledWith({
      event: 'http_internal_error', name: 'TypeError', code: 'INTERNAL_SERVER_ERROR',
    })
  } finally {
    consoleError.mockRestore()
  }
})
