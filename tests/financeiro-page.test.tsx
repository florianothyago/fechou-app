/** @vitest-environment jsdom */

import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { FinanceWorkspace } from '@/features/finance/components/finance-workspace'
import { clearSessionCommands } from '@/features/shared/commands/session-command-storage'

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
    cleanup()
    clearSessionCommands({ salonId: 'test-salon', userId: 'test-user' })
    vi.clearAllMocks()
    mockUseTema.mockReturnValue({ tema: 'day', toggleTema: mockToggleTema, isDay: true })
    mockUseSession.mockReturnValue({ userName: 'Gestora', scope: { salonId: 'test-salon', userId: 'test-user' }, error: null })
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
          json: async () => ({ itens: [], resumoDiario: [], total: 0, quantidade: 0, unit: 'BRL', series: [], period: { fromInclusive: '2026-10-21', toExclusive: '2026-10-28', basis: 'appointment-civil', timeZone: null } }),
        } as Response)
      }

      return Promise.resolve({ ok: true, json: async () => ({}) } as Response)
    })

    vi.stubGlobal('fetch', fetchMock)

    render(<FinanceWorkspace scope={mockUseSession().scope} userName="Gestora" tema="day" toggleTema={mockToggleTema} isDay onOpenConfig={() => undefined} />)

    const input = await screen.findByLabelText(/valor do repasse/i)
    fireEvent.change(input, { target: { value: '999' } })
    await waitFor(() => expect(screen.getByRole('button', { name: /pagar/i })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: /pagar/i }))

    expect((await screen.findAllByText(/repasse parcial/i)).length).toBeGreaterThan(0)
    expect(await screen.findByText(/valor informado excede o saldo disponível/i)).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalledWith('/api/saldos/pagar', expect.anything())
  })
  function json(value: unknown, status = 200) { return Promise.resolve(new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } })) }
  function financialFetch(payment: (init: RequestInit) => Promise<Response>, failAfterPayment = false) {
    let paid = false
    return vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input)
      if (path === '/api/saldos/pagar') { paid = true; return payment(init ?? {}) }
      if (path === '/api/saldos') return failAfterPayment && paid ? json({}, 500) : json({ profissionais: [{ profissionalId: 'p1', nome: 'Joana', tipoVinculo: 'comissionada', geraFinanceiro: true, saldoAPagar: paid ? 40 : 60 }], totalGeral: paid ? 40 : 60 })
      if (path.startsWith('/api/historico')) return json({ itens: [], resumoDiario: [], total: 0, quantidade: 0, unit: 'BRL', series: [], period: { fromInclusive: '2026-10-21', toExclusive: '2026-10-28', basis: 'appointment-civil', timeZone: null } })
      return json({})
    })
  }

  it('retries an uncertain payment with identical key and body, even after remount', async () => {
    let attempts = 0
    const fetchMock = financialFetch(() => ++attempts === 1 ? Promise.reject(new TypeError('connection lost')) : json({ profissional: 'Joana', valorRepasse: 20, saldoRestante: 40 }))
    vi.stubGlobal('fetch', fetchMock)
    const first = render(<FinanceWorkspace scope={mockUseSession().scope} userName="Gestora" tema="day" toggleTema={mockToggleTema} isDay onOpenConfig={() => undefined} />)
    fireEvent.change(await screen.findByLabelText('Valor do repasse'), { target: { value: '20' } })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Pagar' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Pagar' }))
    await screen.findByRole('button', { name: 'Retomar repasse' })
    first.unmount()
    render(<FinanceWorkspace scope={mockUseSession().scope} userName="Gestora" tema="day" toggleTema={mockToggleTema} isDay onOpenConfig={() => undefined} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Retomar repasse' }))
    await screen.findByText(/Repasse confirmado:/)
    const calls = fetchMock.mock.calls.filter(call => String(call[0]) === '/api/saldos/pagar')
    expect(calls).toHaveLength(2)
    expect(calls[0][1]?.body).toBe(calls[1][1]?.body)
    expect(new Headers(calls[0][1]?.headers).get('Idempotency-Key')).toBeTruthy()
    expect(new Headers(calls[0][1]?.headers).get('Idempotency-Key')).toBe(new Headers(calls[1][1]?.headers).get('Idempotency-Key'))
    expect(JSON.parse(String(calls[0][1]?.body))).toEqual({ profissionalId: 'p1', valor: 20 })
  })

  it('keeps a confirmed payment when balance refresh fails and offers no payment retry', async () => {
    const fetchMock = financialFetch(() => json({ profissional: 'Joana', valorRepasse: 20, saldoRestante: 40 }), true)
    vi.stubGlobal('fetch', fetchMock)
    render(<FinanceWorkspace scope={mockUseSession().scope} userName="Gestora" tema="day" toggleTema={mockToggleTema} isDay onOpenConfig={() => undefined} />)
    fireEvent.change(await screen.findByLabelText('Valor do repasse'), { target: { value: '20' } })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Pagar' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Pagar' }))
    await screen.findByText(/Repasse confirmado:/)
    await screen.findByText(/O repasse foi confirmado, mas/)
    expect(screen.queryByRole('button', { name: 'Retomar repasse' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Pagar' })).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.filter(call => String(call[0]) === '/api/saldos/pagar')).toHaveLength(1)
  })

  it('does not display an empty balance as success after an invalid first response', async () => {
    vi.stubGlobal('fetch', financialFetch(() => json({})).mockImplementation(() => json({}, 500)))
    render(<FinanceWorkspace scope={mockUseSession().scope} userName="Gestora" tema="day" toggleTema={mockToggleTema} isDay onOpenConfig={() => undefined} />)
    await screen.findByText(/Saldos indisponíveis/)
    expect(screen.queryByText('Nenhum saldo pendente')).not.toBeInTheDocument()
    expect(screen.queryByText('Nenhum atendimento finalizado')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Pagar' })).not.toBeInTheDocument()
  })

  it('does not send a payment without a validated session scope', async () => {
    mockUseSession.mockReturnValue({ userName: '', scope: null, error: null })
    const fetchMock = financialFetch(() => json({}))
    vi.stubGlobal('fetch', fetchMock)
    render(<FinanceWorkspace scope={mockUseSession().scope} userName="Gestora" tema="day" toggleTema={mockToggleTema} isDay onOpenConfig={() => undefined} />)
    await screen.findByRole('alert')
    expect(screen.queryByRole('button', { name: 'Pagar' })).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.filter(call => String(call[0]) === '/api/saldos/pagar')).toHaveLength(0)
  })

})
