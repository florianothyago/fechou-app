import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { AreaTrajectoryChart } from '../charts/area-trajectory-chart'
import { RevenueSplitArc } from '../charts/revenue-split-arc'
import { DualBarList } from '../charts/dual-bar-list'

afterEach(cleanup)

describe('Gráficos Fintech Clean Editorial (Parte 1)', () => {
  it('renderiza AreaTrajectoryChart com matriz pontilhada, pílula lavanda (nunca preta) e tooltip só sob foco/hover', () => {
    const { container } = render(
      <AreaTrajectoryChart
        totalDays={30}
        current={[
          { day: 1, value: 1200, dateLabel: '01 out' },
          { day: 15, value: 21400, dateLabel: '15 out' },
          { day: 24, value: 38420, dateLabel: '24 out' },
        ]}
        forecast={[
          { day: 24, value: 38420, dateLabel: '24 out' },
          { day: 30, value: 44180, dateLabel: '30 out' },
        ]}
        previous={[
          { day: 1, value: 1000 },
          { day: 15, value: 19200 },
          { day: 24, value: 34300 },
          { day: 30, value: 41200 },
        ]}
        todayBadgeLabel="R$ 38.420"
        ariaLabel="Faturamento acumulado de R$ 38.420 até o dia 24"
      />,
    )
    expect(screen.getByRole('img', { name: /Faturamento acumulado de R\$ 38\.420/ })).toBeInTheDocument()
    expect(screen.getByText('R$ 38.420')).toBeInTheDocument()
    expect(container.querySelector('pattern')).toBeInTheDocument()
    expect(container.innerHTML).not.toContain('1A1C23')
    expect(container.innerHTML).not.toContain('fixas cobertas')
    expect(screen.queryByRole('tooltip')).toBeNull()

    const trigger = screen.getByRole('button', { name: /24 out/i })
    fireEvent.focus(trigger)
    expect(screen.getByRole('tooltip')).toHaveTextContent(/38\.420/)
    fireEvent.blur(trigger)
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('renderiza AreaTrajectoryChart vazio/zerado sem NaN', () => {
    const { container } = render(<AreaTrajectoryChart totalDays={30} current={[]} />)
    expect(container.innerHTML).not.toContain('NaN')
    expect(container.innerHTML).not.toContain('Infinity')
  })

  it('renderiza RevenueSplitArc com valor central e 3 linhas separadas por fio 0.5px e trata grossValue=0 sem NaN', () => {
    const { container, rerender } = render(
      <RevenueSplitArc
        netValue={11420}
        marginPct={29.7}
        grossValue={38420}
        items={[
          { id: 'eq', label: 'Equipe e comissões', value: 17150, pct: 44.6, tone: 'purple-light' },
          { id: 'de', label: 'Despesas fixas + variáveis', value: 9850, pct: 25.6, tone: 'coral' },
          { id: 'lu', label: 'Lucro líquido do salão', value: 11420, pct: 29.7, tone: 'purple-dark' },
        ]}
      />,
    )
    expect(screen.getByText('Equipe e comissões')).toBeInTheDocument()
    expect(screen.getByText(/29,7%/)).toBeInTheDocument()
    expect(container.querySelector('dl.divide-hair')).toBeInTheDocument()

    rerender(<RevenueSplitArc netValue={0} marginPct={0} grossValue={0} items={[]} />)
    expect(container.innerHTML).not.toContain('NaN')
    expect(container.innerHTML).not.toContain('Infinity')
  })

  it('renderiza DualBarList com pílula lavanda do ganho líquido do salão por serviço e rodapé', () => {
    render(
      <DualBarList
        items={[
          {
            id: 's1',
            label: 'Mechas + tonalização',
            subtitle: '34 atend.',
            grossValue: 9860,
            formattedGross: 'R$ 9.860',
            netSalonValue: 2960,
            netSalonLabel: 'R$ 2.960 salão (30%)',
          },
        ]}
        footerLeft="Adicionais vendidos em 22% dos atendimentos"
        footerRight="R$ 3.680"
      />,
    )
    expect(screen.getByTitle('Mechas + tonalização')).toBeInTheDocument()
    expect(screen.getByText('R$ 2.960 salão (30%)')).toBeInTheDocument()
    expect(screen.getByText('R$ 9.860')).toBeInTheDocument()
    expect(screen.getByText('R$ 3.680')).toBeInTheDocument()
  })
})
