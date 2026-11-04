import { beforeEach, describe, expect, it, vi } from 'vitest'

const findUnique = vi.fn()
let bancoFora = false
vi.mock('@/lib/db', () => ({
  db: { usuario: { findUnique: (...a: unknown[]) => (bancoFora ? Promise.reject(new Error('banco fora')) : findUnique(...a)) } },
}))

import { sessaoRevogada } from '@/shared/http/session-revocation'

describe('sessaoRevogada', () => {
  beforeEach(() => findUnique.mockReset())

  it('sessão anterior à troca cai; a emitida no mesmo segundo ou depois fica', async () => {
    findUnique.mockResolvedValue({ sessoesValidasDesde: new Date(10_500) })
    expect(await sessaoRevogada('a', 9, 1_000)).toBe(true)
    expect(await sessaoRevogada('a', 10, 1_000)).toBe(false)
    expect(await sessaoRevogada('a', 11, 1_000)).toBe(false)
  })

  it('guarda a leitura por 15 s e relê depois', async () => {
    findUnique.mockResolvedValue({ sessoesValidasDesde: null })
    expect(await sessaoRevogada('b', 5, 1_000)).toBe(false)
    expect(await sessaoRevogada('b', 5, 15_000)).toBe(false)
    expect(findUnique).toHaveBeenCalledTimes(1)
    findUnique.mockResolvedValue({ sessoesValidasDesde: new Date(10_000) })
    expect(await sessaoRevogada('b', 5, 17_000)).toBe(true)
  })

  it('sem iat ou com banco fora, não derruba a sessão', async () => {
    expect(await sessaoRevogada('c', undefined)).toBe(false)
    bancoFora = true
    expect(await sessaoRevogada('d', 5)).toBe(false)
    bancoFora = false
  })
})
