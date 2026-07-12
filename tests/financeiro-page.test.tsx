/** @vitest-environment jsdom */

import { render, screen, fireEvent } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import FinanceiroPage from '@/app/financeiro/page'

const mockToggleTema = vi.fn()
const mockUseTema = vi.fn()
const mockUseSession = vi.fn()

vi.mock('@/hooks/useTema', () => ({
  useTema: () => mockUseTema(),
}))

vi.mock('@/hooks/useSession', () => ({
  useSession: () => mockUseSession(),
}))

vi.mock('@/components/bottom-nav', () => ({
  BottomNav: () => <div data-testid="bottom-nav" />,
}))

vi.mock('@/components/config-drawer', () => ({
  ConfigDrawer: () => <div data-testid="config-drawer" />,
}))

describe('FinanceiroPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseTema.mockReturnValue({ tema: 'day', toggleTema: mockToggleTema, isDay: true })
    mockUseSession.mockReturnValue({ userName: 'Gestora' })
  })

  it('mostra erro quando o valor do repasse excede o saldo disponível', async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString()

      if (url === '/api/saldos') {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            profissionais: [{ profissionalId: 'p1', nome: 'Joana', tipoVinculo: 'comissionado', geraFinanceiro: true, saldoAPagar: 60 }],
            totalGeral: 60,
          }),
        } as Response)
      }

      if (url.startsWith('/api/historico')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ itens: [], resumoDiario: [], total: 0, quantidade: 0 }),
        } as Response)
      }

      return Promise.resolve({ ok: true, json: async () => ({}) } as Response)
    })

    vi.stubGlobal('fetch', fetchMock)

    render(<FinanceiroPage />)

    const input = await screen.findByLabelText(/valor do repasse/i)
    fireEvent.change(input, { target: { value: '999' } })
    fireEvent.click(screen.getByRole('button', { name: /pagar/i }))

    expect((await screen.findAllByText(/repasse parcial/i)).length).toBeGreaterThan(0)
    expect(await screen.findByText(/valor informado excede o saldo disponível/i)).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalledWith('/api/saldos/pagar', expect.anything())
  })
})
