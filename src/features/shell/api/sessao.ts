import { requestJson } from '@/features/shared/http/request-json'

/** `POST /api/auth/logout`; só resolve com `{ ok: true }`. */
export function sairDaConta() {
  return requestJson(
    '/api/auth/logout',
    (valor) => {
      if (!valor || typeof valor !== 'object' || (valor as { ok?: unknown }).ok !== true) throw new Error('Resposta de saída inválida')
      return true
    },
    { method: 'POST' },
  )
}
