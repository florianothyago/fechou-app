// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { Avatar } from '../avatar'

afterEach(cleanup)

describe('Avatar', () => {
  it('THY-56: mostra as iniciais locais, sem pedir imagem a ninguém', () => {
    const { container } = render(<Avatar nome="Marina Alves" tamanho={40} />)
    expect(container.textContent).toBe('MA')
    expect(container.querySelector('img')).toBeNull()
    expect(container.innerHTML).not.toContain('dicebear')
  })

  it('sem nome mostra um marcador', () => {
    const { container } = render(<Avatar nome="" />)
    expect(container.textContent).toBe('?')
    expect(container.querySelector('img')).toBeNull()
  })
})
