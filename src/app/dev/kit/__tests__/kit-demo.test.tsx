import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { installDomStubs } from '@/components/v3/__tests__/harness'
import { KitDemo } from '../kit-demo'

afterEach(cleanup)

describe('Vitrine /dev/kit completa', () => {
  it('renderiza as seções atômicas, blocos compostos do produto e gráficos Fintech Clean Editorial', () => {
    installDomStubs()
    render(<KitDemo />)
    expect(screen.getByRole('heading', { name: /Blocos compostos do produto/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Dashboards & Gráficos/i })).toBeInTheDocument()
    expect(screen.getByText('Seus ganhos hoje')).toBeInTheDocument()
    expect(screen.getAllByText('Lucro líquido do salão').length).toBeGreaterThanOrEqual(2)
    expect(screen.getAllByText(/Mechas \+ tonalização/).length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText('R$ 2.960 salão (30%)')).toBeInTheDocument()
  })
})
