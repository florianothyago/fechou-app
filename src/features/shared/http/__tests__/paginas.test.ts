import { describe, expect, it, vi } from 'vitest'

import { HttpError } from '../http-error'
import { MAXIMO_DE_PAGINAS, lerTodasAsPaginas } from '../ler-todas-as-paginas'

const pagina = (ids: string[], nextCursor: string | null) => ({ itens: ids.map((id) => ({ id })), nextCursor })

describe('lerTodasAsPaginas', () => {
  it('segue o cursor até o fim, na ordem, e não repete quem veio em duas páginas', async () => {
    const paginas: Record<string, ReturnType<typeof pagina>> = { '': pagina(['a', 'b'], 'p2'), p2: pagina(['b', 'c'], 'p3'), p3: pagina(['d'], null) }
    const buscar = vi.fn(async (cursor: string | null) => paginas[cursor ?? ''])
    expect((await lerTodasAsPaginas(buscar)).map((i) => i.id)).toEqual(['a', 'b', 'c', 'd'])
    expect(buscar.mock.calls.map((c) => c[0])).toEqual([null, 'p2', 'p3'])
  })

  it('falha numa página falha a leitura inteira: nunca entrega lista pela metade', async () => {
    const buscar = vi.fn(async (cursor: string | null) => {
      if (cursor) throw new HttpError('server', 503)
      return pagina(['a'], 'p2')
    })
    await expect(lerTodasAsPaginas(buscar)).rejects.toMatchObject({ kind: 'server' })
  })

  it('cursor repetido é erro, não laço sem fim', async () => {
    const buscar = vi.fn(async () => pagina(['a'], 'igual'))
    await expect(lerTodasAsPaginas(buscar)).rejects.toMatchObject({ kind: 'invalid-response' })
    expect(buscar).toHaveBeenCalledTimes(2)
  })

  it('para na trava de páginas com erro', async () => {
    let n = 0
    const buscar = vi.fn(async () => pagina([`i${n}`], `p${(n += 1)}`))
    await expect(lerTodasAsPaginas(buscar)).rejects.toMatchObject({ kind: 'invalid-response' })
    expect(buscar).toHaveBeenCalledTimes(MAXIMO_DE_PAGINAS)
  })

  it('cancelada no meio, não pede a página seguinte', async () => {
    const controle = new AbortController()
    const buscar = vi.fn(async () => {
      controle.abort()
      return pagina(['a'], 'p2')
    })
    await expect(lerTodasAsPaginas(buscar, controle.signal)).rejects.toMatchObject({ kind: 'aborted' })
    expect(buscar).toHaveBeenCalledTimes(1)
  })
})
