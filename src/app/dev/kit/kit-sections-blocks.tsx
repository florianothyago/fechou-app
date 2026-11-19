'use client'

import * as React from 'react'
import { CheckIcon, ClockIcon, ReceiptTextIcon, SparklesIcon } from 'lucide-react'

import {
  ActionButton,
  EarningsHeroTile,
  GroupedRowList,
  NextClientCard,
  SectionHeader,
  StatusBanner,
  StepTimeline,
  SuggestionCard,
  Tile,
  WhatsAppCircleButton,
} from '@/components/v3'

export function KitSectionsBlocks({ onAction }: { onAction: (label: string) => void }) {
  return (
    <section className="mt-10 space-y-6">
      <SectionHeader
        title="Blocos compostos do produto"
        hint="kit-01 · v3"
        description="Hero da profissional, botões de ação, Próxima cliente nos 3 momentos, sugestões, listas agrupadas, linha do tempo e banners."
      />

      <Tile className="space-y-4">
        <small className="block text-xs font-medium text-ink-2">ActionButton & WhatsAppCircleButton</small>
        <div className="flex flex-wrap items-center gap-2.5">
          <ActionButton variant="coral" onClick={() => onAction('Coral')}>Fechar comanda</ActionButton>
          <ActionButton variant="purple" onClick={() => onAction('Purple')}>Chegou · começar</ActionButton>
          <ActionButton variant="soft" onClick={() => onAction('Soft')}>Reagendar</ActionButton>
          <ActionButton variant="line" onClick={() => onAction('Line')}>Não veio</ActionButton>
          <ActionButton variant="dark" size="sm" onClick={() => onAction('Dark sm')}>Verificar</ActionButton>
          <WhatsAppCircleButton onClick={() => onAction('WhatsApp')} label="Abrir WhatsApp de exemplo" />
        </div>
      </Tile>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <EarningsHeroTile
          title="Seus ganhos hoje"
          value={95}
          doneCount={2}
          totalCount={6}
          pills={['2 de 6 atendimentos', 'Até 18h ≈ R$ 220', 'Hoje às 17:00']}
          onOpenAction={() => onAction('Abrir ganhos')}
        />
        <div className="space-y-3">
          <SuggestionCard
            tone="lavender"
            tag="Horário livre"
            title="Hoje 14h – 16h sem agendamento"
            description="3 clientes habituais costumam cortar perto dessa faixa."
            potentialValue={280}
            footerLabel="Divulgar horário livre"
            onAction={() => onAction('Sugestão horário livre')}
          />
          <SuggestionCard
            tone="coral"
            tag="Cliente sumida"
            title="Paula e mais 3 passaram de 60 dias"
            description="Elas costumam voltar a cada 40 dias."
            potentialValue={640}
            footerLabel="Ver lista para chamar"
            onAction={() => onAction('Sugestão cliente sumida')}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <NextClientCard
          state="normal"
          timeBadge="em 10 min"
          clientName="Carla Mendes"
          scheduleLabel="10:30 – 12:00 · 9ª visita"
          items={[
            { label: 'Coloração raiz', value: 170 },
            { label: 'Hidratação profunda', value: 30 },
          ]}
          note="6.0 + 6.35 (20 vol, 35 min)"
          careAlert="Sensibilidade a amônia"
          onWhatsApp={() => onAction('WhatsApp Carla')}
          primaryActionLabel="Chegou · começar"
          onPrimaryAction={() => onAction('Começar Carla')}
        />
        <NextClientCard
          state="late"
          timeBadge="+ 15 min de atraso"
          clientName="Laura Pires"
          scheduleLabel="11:00 – 12:00"
          items={[{ label: 'Escova modelada', value: 95 }]}
          onWhatsApp={() => onAction('WhatsApp Laura')}
          secondaryActionLabel="Não veio"
          onSecondaryAction={() => onAction('Falta Laura')}
          primaryActionLabel="Chegou"
          onPrimaryAction={() => onAction('Chegou Laura')}
        />
        <NextClientCard
          state="in_service"
          timeBadge="agora"
          clientName="Marina Alves"
          scheduleLabel="Mechas + tonalização"
          items={[]}
          progressPct={68}
          startLabel="começou 10:35"
          endLabel="termina ≈ 12:20"
          impactNotice="Começou 10 min depois; o horário das 12:30 fica mais justo."
          onWhatsApp={() => onAction('WhatsApp Marina')}
          primaryActionLabel="Fechar comanda"
          onPrimaryAction={() => onAction('Fechar Marina')}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <GroupedRowList
            rows={[
              {
                id: 'r1',
                tone: 'warn',
                icon: <ReceiptTextIcon />,
                title: '2 comandas abertas',
                subtitle: 'Paula Santos · R$ 180',
                actionLabel: 'Fechar',
                onAction: () => onAction('Fechar comanda aberta'),
              },
              {
                id: 'r2',
                tone: 'purple',
                icon: <ClockIcon />,
                title: '3 aguardando confirmação',
                subtitle: 'Horários de amanhã pela manhã',
                actionLabel: 'Ver',
                onAction: () => onAction('Ver confirmações'),
              },
            ]}
          />
          <GroupedRowList rows={[]} emptyTitle="Tudo em dia" emptySubtitle="Nenhuma pendência no balcão agora." />
        </div>

        <div className="space-y-3">
          <StepTimeline
            steps={[
              { id: 't1', title: 'Comanda fechada', subtitle: 'Pix · R$ 190,00', status: 'done' },
              { id: 't2', title: 'Sua parte separada', subtitle: 'Comissão R$ 95,00', status: 'current' },
              { id: 't3', title: 'Repasse quinzenal previsto', subtitle: 'Sexta-feira às 17:00', status: 'pending' },
              { id: 't4', title: 'Aguardando retorno da rede', status: 'unsure' },
            ]}
          />
          <StatusBanner
            tone="warn"
            title="1 fechamento sem confirmação"
            description="Marina Alves · Coloração · R$ 190,00"
            actionLabel="Verificar"
            onAction={() => onAction('Verificar banner')}
          />
          <StatusBanner
            tone="ok"
            title="Tudo conferido no caixa de hoje"
            description="Diferença zero nas formas de pagamento"
          />
        </div>
      </div>

      <div className="sr-only" aria-hidden="true">
        <CheckIcon />
        <SparklesIcon />
      </div>
    </section>
  )
}
