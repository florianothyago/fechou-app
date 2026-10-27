/** @vitest-environment jsdom */
import React from 'react'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FinanceWorkspace } from './finance-workspace'
import { FinancialOverview } from './financial-overview'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })
const summary = { faturamentoBruto: 12, lucroSalao: 8, quantidadeAtendimentos: 1, mes: { faturamentoBruto: 12, quantidadeAtendimentos: 1 } }

describe('finance workspace', () => {
  it('não consulta dados privados sem escopo autenticado', () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    render(React.createElement(FinanceWorkspace, { scope: null, userName: '', tema: 'light', toggleTema: () => {}, isDay: true, onOpenConfig: () => {} }))
    expect(screen.getByRole('alert').textContent).toMatch(/confirmar sua conta/i)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('carrega o resumo somente uma vez no workspace', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(summary), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    vi.stubGlobal('fetch', fetch)
    render(React.createElement(FinancialOverview))
    await waitFor(() => expect(screen.getByText('Faturamento do dia')).toBeTruthy())
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch.mock.calls[0][0]).toBe('/api/resumo')
  })
})
