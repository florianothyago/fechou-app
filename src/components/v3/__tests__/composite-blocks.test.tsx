import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { WalletIcon } from 'lucide-react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { KpiTile } from '../kpi-tile'
import { EarningsHeroTile } from '../earnings-hero-tile'
import { ActionButton, WhatsAppCircleButton } from '../action-button'

afterEach(cleanup)

describe('KpiTile, EarningsHeroTile e ActionButton', () => {
  it('renderiza KpiTile com IconCircle, Money, DeltaBadge e cápsulas sem NaN', () => {
    const { container } = render(
      <KpiTile
        icon={<WalletIcon />}
        label="Lucro líquido do salão"
        moneyValue={11420}
        delta={18.4}
        subtitle="Margem de 29,7% · fixas cobertas"
        visual={{ kind: 'capsules', points: [2100, 2600, 3100, 3620] }}
      />,
    )
    expect(screen.getByText('Lucro líquido do salão')).toBeInTheDocument()
    expect(screen.getByText('+18,4%')).toBeInTheDocument()
    expect(screen.getByText('alta de')).toBeInTheDocument()
    expect(screen.getByText(/Margem de 29,7%/)).toBeInTheDocument()
    expect(container.querySelector('[data-slot="v3-icon-circle"]')).toBeInTheDocument()
    expect(container.innerHTML).not.toContain('NaN')
  })

  it('renderiza KpiTile accent com barra de progresso realizado + previsão e tolera valores zerados', () => {
    const { container, rerender } = render(
      <KpiTile
        variant="accent"
        icon={<WalletIcon />}
        label="Faturamento bruto"
        moneyValue={38420}
        delta={12}
        visual={{ kind: 'progress', currentPct: 85, forecastPct: 98, leftLabel: 'Previsto: R$ 44.180', rightLabel: '98% da meta' }}
      />,
    )
    expect(screen.getByText('Previsto: R$ 44.180')).toBeInTheDocument()
    expect(screen.getByText('98% da meta')).toBeInTheDocument()
    expect(container.innerHTML).not.toContain('NaN')

    rerender(
      <KpiTile
        icon={<WalletIcon />}
        label="Agenda"
        displayValue="0%"
        visual={{ kind: 'sparkline', points: [0, 0] }}
      />,
    )
    expect(container.innerHTML).not.toContain('NaN')
    expect(container.innerHTML).not.toContain('Infinity')
  })

  it('renderiza EarningsHeroTile com segmentos e pílulas e ActionButton com WhatsAppCircleButton', () => {
    const onClick = vi.fn()
    render(
      <div>
        <EarningsHeroTile
          title="Seus ganhos hoje"
          value={95}
          doneCount={2}
          totalCount={6}
          pills={['2 de 6 atendimentos', 'Até 18h ≈ R$ 220']}
          href="/profissional/ganhos"
        />
        <ActionButton variant="coral" onClick={onClick}>Fechar comanda</ActionButton>
        <WhatsAppCircleButton href="https://wa.me/5511999999999" label="WhatsApp de Carla" />
      </div>,
    )
    expect(screen.getByText('Seus ganhos hoje')).toBeInTheDocument()
    expect(screen.getByText('Até 18h ≈ R$ 220')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Fechar comanda' }))
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('link', { name: 'WhatsApp de Carla' })).toBeInTheDocument()
  })
})
