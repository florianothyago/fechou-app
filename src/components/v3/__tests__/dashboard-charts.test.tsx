import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { AreaTrajectoryChart } from '../charts/area-trajectory-chart'
import { RevenueSplitArc } from '../charts/revenue-split-arc'
import { DualBarList } from '../charts/dual-bar-list'
import { CapsuleBarChart } from '../charts/capsule-bar-chart'
import { ProfessionalPerfCard } from '../charts/professional-perf-card'
import { OccupancyHeatmap } from '../charts/occupancy-heatmap'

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
    expect(screen.getByRole('group', { name: /Faturamento acumulado de R\$ 38\.420/ })).toBeInTheDocument()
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

  it('mantém os pontos focáveis do AreaTrajectoryChart fora de um papel img (axe nested-interactive)', () => {
    render(<AreaTrajectoryChart totalDays={31} current={[{ day: 1, value: 200 }]} ariaLabel="Faturamento acumulado" />)

    const ponto = screen.getByRole('button', { name: /^Dia 1:/ })
    expect(ponto.closest('[role="img"]')).toBeNull()
    expect(screen.getByRole('group', { name: 'Faturamento acumulado' })).toContainElement(ponto)
  })

  it('renderiza AreaTrajectoryChart vazio/zerado sem NaN e não estoura borda direita quando mês anterior tem mais dias', () => {
    const { container, rerender } = render(<AreaTrajectoryChart totalDays={30} current={[]} />)
    expect(container.innerHTML).not.toContain('NaN')
    expect(container.innerHTML).not.toContain('Infinity')

    rerender(
      <AreaTrajectoryChart
        totalDays={30}
        current={[{ day: 1, value: 100 }, { day: 30, value: 3000 }]}
        previous={Array.from({ length: 31 }, (_, i) => ({ day: i + 1, value: (i + 1) * 100 }))}
      />,
    )
    const paths = [...container.querySelectorAll('svg path')].map((p) => p.getAttribute('d') ?? '')
    for (const d of paths) {
      for (const match of d.matchAll(/[MLCQ]\s*([\d.]+)/g)) {
        expect(Number(match[1])).toBeLessThanOrEqual(603)
      }
    }
  })

  it('renderiza RevenueSplitArc com precisão inteira quando solicitada, prejuízo sem 0% falso e trata grossValue=0 sem NaN', () => {
    const { container, rerender } = render(
      <RevenueSplitArc
        netValue={11420.49}
        marginPct={29.7}
        grossValue={38420}
        precision="integer"
        items={[
          { id: 'eq', label: 'Equipe e comissões', value: 17150.2, pct: 44.6, tone: 'purple-light' },
          { id: 'de', label: 'Despesas fixas + variáveis', value: 9850, pct: 25.6, tone: 'coral' },
          { id: 'lu', label: 'Lucro líquido do salão', value: 11420.49, pct: 29.7, tone: 'purple-dark' },
        ]}
      />,
    )
    expect(screen.getByText('Equipe e comissões')).toBeInTheDocument()
    expect(screen.getAllByText('R$ 11.420').length).toBeGreaterThanOrEqual(2)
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

describe('Gráficos Fintech Clean Editorial (Parte 2)', () => {
  it('renderiza CapsuleBarChart nos modos paired (6 meses) e single (30 dias) e tolera valores zero sem NaN', () => {
    const { container, rerender } = render(
      <CapsuleBarChart
        mode="paired"
        items={[
          { id: 'set', label: 'Set', primaryValue: 130, secondaryValue: 32 },
          { id: 'out', label: 'Out', primaryValue: 142, secondaryValue: 38, active: true },
        ]}
      />,
    )
    expect(screen.getAllByText('Out').length).toBeGreaterThan(0)
    expect(container.innerHTML).not.toContain('NaN')

    rerender(
      <CapsuleBarChart
        mode="single"
        items={[
          { id: '01', label: '1', primaryValue: 0 },
          { id: '24', label: '24', primaryValue: 0, active: true },
        ]}
      />,
    )
    expect(screen.getAllByText('24').length).toBeGreaterThan(0)
    expect(container.innerHTML).not.toContain('NaN')
  })

  it('renderiza ProfessionalPerfCard com nome completo, especialidade e 2 anéis (% ocupada e % voltam)', () => {
    render(
      <ProfessionalPerfCard
        name="Bruna Alves"
        specialty="Colorista"
        deltaPct={14}
        revenueFormatted="R$ 14.820"
        ticketFormatted="R$ 239"
        occupancyPct={84}
        returnPct={79}
      />,
    )
    expect(screen.getByText('Bruna Alves')).toBeInTheDocument()
    expect(screen.getByText('Colorista')).toBeInTheDocument()
    expect(screen.getByText('84%')).toBeInTheDocument()
    expect(screen.getByText('79%')).toBeInTheDocument()
    expect(screen.getByText('+14%')).toBeInTheDocument()
  })

  it('renderiza OccupancyHeatmap com janela ociosa destacada em coral e rodapé de ação', () => {
    const { container } = render(
      <OccupancyHeatmap
        days={[{ dia: 2, nome: 'ter' }, { dia: 3, nome: 'qua' }]}
        hours={[9, 10, 14, 15]}
        maxPct={90}
        getValue={(_d, h) => (h >= 14 ? 32 : 80)}
        isIdleCell={(_d, h) => h >= 14}
        idleWindow={{ label: 'Terça e Quarta · 14h às 17h (32% ocupada)', potentialFormatted: '+R$ 2.400/mês' }}
        actionLabel="Criar campanha →"
        onAction={() => {}}
      />,
    )
    expect(screen.getByText(/Terça e Quarta · 14h às 17h/)).toBeInTheDocument()
    expect(screen.getByText('+R$ 2.400/mês')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Criar campanha →' })).toBeInTheDocument()
    expect(container.querySelectorAll('.ring-coral-d').length).toBe(4)
  })
})
