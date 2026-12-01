// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import LoginPage from '../page'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }), useSearchParams: () => new URLSearchParams() }))
afterEach(cleanup)

describe('cadastro do salão', () => {
  it('THY-60: o prefixo do link usa o domínio em que o app está aberto', () => {
    render(<LoginPage />)
    fireEvent.click(screen.getByRole('tab', { name: 'Criar Conta' }))
    expect(screen.getByText(`${window.location.host}/`)).toBeTruthy()
    expect(document.body.textContent).not.toContain('fechou.app')
  })
})
