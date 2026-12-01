// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'

import { compartilharLink } from '..'

const pedido = { titulo: 'Reserve comigo', url: 'https://app.test/studio/bruna' }
function navegador(extra: { share?: unknown; writeText?: unknown }) {
  vi.stubGlobal('navigator', { share: extra.share, clipboard: extra.writeText ? { writeText: extra.writeText } : undefined })
}
afterEach(() => vi.unstubAllGlobals())

describe('compartilharLink', () => {
  it('usa o compartilhar do aparelho', async () => {
    const share = vi.fn(async () => {})
    const writeText = vi.fn(async () => {})
    navegador({ share, writeText })
    expect(await compartilharLink(pedido)).toBe('compartilhado')
    expect(share).toHaveBeenCalledWith({ title: 'Reserve comigo', url: pedido.url })
    expect(writeText).not.toHaveBeenCalled()
  })

  it('quem desiste de compartilhar não tem o link copiado por baixo', async () => {
    const writeText = vi.fn(async () => {})
    navegador({ share: vi.fn(async () => { throw new DOMException('cancelado', 'AbortError') }), writeText })
    expect(await compartilharLink(pedido)).toBe('cancelado')
    expect(writeText).not.toHaveBeenCalled()
  })

  it.each([
    ['sem compartilhar no aparelho', undefined],
    ['compartilhar recusado pelo navegador', vi.fn(async () => { throw new DOMException('negado', 'NotAllowedError') })],
  ])('%s: copia o link', async (_caso, share) => {
    const writeText = vi.fn(async () => {})
    navegador({ share, writeText })
    expect(await compartilharLink(pedido)).toBe('copiado')
    expect(writeText).toHaveBeenCalledWith(pedido.url)
  })

  it.each([
    ['sem área de transferência', undefined],
    ['cópia recusada', vi.fn(async () => { throw new Error('x') })],
  ])('%s: avisa que não deu', async (_caso, writeText) => {
    navegador({ writeText })
    expect(await compartilharLink(pedido)).toBe('indisponivel')
  })
})
