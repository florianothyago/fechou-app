import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { WalletIcon } from 'lucide-react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { KpiTile } from '../kpi-tile'
import { EarningsHeroTile } from '../earnings-hero-tile'
import { ActionButton, WhatsAppCircleButton } from '../action-button'
import { NextClientCard } from '../next-client-card'
import { SuggestionCard } from '../suggestion-card'
import { GroupedRowList, StepTimeline, StatusBanner } from '../grouped-list'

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

describe('Blocos operacionais kit-01', () => {
  it('renderiza NextClientCard nos 3 estados (normal, late e in_service)', () => {
    const onPrimary = vi.fn()
    const onSecondary = vi.fn()
    const { rerender } = render(
      <NextClientCard
        state="normal"
        timeBadge="em 10 min"
        clientName="Carla Mendes"
        scheduleLabel="10:30 – 12:00 · 9ª visita"
        items={[
          { label: 'Coloração raiz', value: 170 },
          { label: 'Hidratação', value: 30 },
        ]}
        note="6.0 + 6.35 (20 vol, 35 min)"
        careAlert="Sensibilidade a amônia"
        whatsappHref="https://wa.me/5511999999999"
        primaryActionLabel="Chegou · começar"
        onPrimaryAction={onPrimary}
      />,
    )
    expect(screen.getByText('Carla Mendes')).toBeInTheDocument()
    expect(screen.getByText('Coloração raiz')).toBeInTheDocument()
    expect(screen.getByText(/Sensibilidade a amônia/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Chegou · começar' }))
    expect(onPrimary).toHaveBeenCalledTimes(1)

    rerender(
      <NextClientCard
        state="late"
        timeBadge="+ 15 min de atraso"
        clientName="Carla Mendes"
        scheduleLabel="10:30 – 12:00"
        items={[{ label: 'Coloração raiz' }]}
        primaryActionLabel="Chegou"
        secondaryActionLabel="Não veio"
        onSecondaryAction={onSecondary}
      />,
    )
    expect(screen.getByText('+ 15 min de atraso')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Não veio' }))
    expect(onSecondary).toHaveBeenCalledTimes(1)

    rerender(
      <NextClientCard
        state="in_service"
        timeBadge="agora"
        clientName="Carla Mendes"
        scheduleLabel="Coloração + Hidratação"
        items={[]}
        progressPct={65}
        startLabel="começou 10:35"
        endLabel="termina ≈ 12:05"
        impactNotice="Começou 10 min depois. Seu almoço das 12:00 fica 15 min mais curto."
        primaryActionLabel="Fechar comanda"
      />,
    )
    expect(screen.getByRole('button', { name: 'Fechar comanda' })).toBeInTheDocument()
    expect(screen.getByText(/Começou 10 min depois/)).toBeInTheDocument()
  })

  it('renderiza SuggestionCard, GroupedRowList (lista e vazio), StepTimeline e StatusBanner', () => {
    const onVerify = vi.fn()
    const { rerender } = render(
      <div>
        <SuggestionCard
          tone="coral"
          tag="Cliente sumida"
          title="Paula e mais 3 passaram de 60 dias"
          description="Elas costumam voltar a cada 40 dias."
          potentialValue={640}
          footerLabel="Ver lista para chamar"
        />
        <GroupedRowList
          rows={[
            { id: '1', tone: 'warn', title: '2 comandas abertas', subtitle: 'Beatriz · R$ 340', actionLabel: 'Fechar' },
          ]}
        />
        <StepTimeline
          steps={[
            { id: 's1', title: 'Comanda fechada', subtitle: 'Pix · R$ 190,00', status: 'done' },
            { id: 's2', title: 'Sua parte separada', subtitle: 'R$ 95,00', status: 'current' },
            { id: 's3', title: 'Na gaveta do dia', status: 'pending' },
            { id: 's4', title: 'Conferir conexão', status: 'unsure' },
          ]}
        />
        <StatusBanner
          tone="warn"
          title="1 fechamento sem confirmação"
          description="Marina Alves · Coloração · R$ 190"
          actionLabel="Verificar"
          onAction={onVerify}
        />
      </div>,
    )
    expect(screen.getByText('Paula e mais 3 passaram de 60 dias')).toBeInTheDocument()
    expect(screen.getByText(/Potencial/)).toBeInTheDocument()
    expect(screen.getByText('2 comandas abertas')).toBeInTheDocument()
    expect(screen.getByText('Sua parte separada')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Verificar' }))
    expect(onVerify).toHaveBeenCalledTimes(1)

    rerender(<GroupedRowList rows={[]} emptyTitle="Tudo em dia" emptySubtitle="Nenhuma pendência no balcão." />)
    expect(screen.getByText('Tudo em dia')).toBeInTheDocument()
  })
})
