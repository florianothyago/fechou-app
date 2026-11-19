'use client'

import * as React from 'react'
import { CalendarIcon, HomeIcon, ReceiptTextIcon, UsersIcon, WalletIcon } from 'lucide-react'

import {
  AreaTrajectoryChart,
  CapsuleBarChart,
  DualBarList,
  KpiTile,
  OccupancyHeatmap,
  ProfessionalPerfCard,
  RevenueSplitArc,
  SectionHeader,
  Tile,
} from '@/components/v3'

const heatmapDays = [
  { dia: 2, nome: 'ter' },
  { dia: 3, nome: 'qua' },
  { dia: 4, nome: 'qui' },
  { dia: 5, nome: 'sex' },
  { dia: 6, nome: 'sáb' },
]

const heatmapHours = [9, 10, 11, 14, 15, 16, 17]

const heatmapValues: Record<string, number> = {
  '2:9': 65, '2:10': 72, '2:11': 60, '2:14': 28, '2:15': 30, '2:16': 35, '2:17': 55,
  '3:9': 70, '3:10': 78, '3:11': 64, '3:14': 34, '3:15': 32, '3:16': 40, '3:17': 68,
  '4:9': 80, '4:10': 84, '4:11': 76, '4:14': 72, '4:15': 78, '4:16': 82, '4:17': 85,
  '5:9': 86, '5:10': 92, '5:11': 90, '5:14': 88, '5:15': 94, '5:16': 91, '5:17': 82,
  '6:9': 96, '6:10': 98, '6:11': 95, '6:14': 92, '6:15': 90, '6:16': 84, '6:17': 70,
}

export function KitSectionsCharts({ onAction }: { onAction: (label: string) => void }) {
  return (
    <section className="mt-10 space-y-6">
      <SectionHeader
        title="Dashboards & Gráficos"
        hint="Fintech Clean Editorial"
        description="KPIs em peso 300 com círculo fino .icirc, trajetória em matriz pontilhada, meia-lua 180°, barras duplas de margem do salão e cápsulas verticais."
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiTile
          variant="accent"
          icon={<WalletIcon />}
          label="Faturamento bruto"
          moneyValue={38420}
          delta={12}
          visual={{
            kind: 'progress',
            currentPct: 85,
            forecastPct: 98,
            leftLabel: 'Previsto: R$ 44.180',
            rightLabel: '98% da meta',
          }}
        />
        <KpiTile
          icon={<HomeIcon />}
          label="Lucro líquido do salão"
          moneyValue={11420}
          delta={18.4}
          subtitle="Margem de 29,7% · fixas cobertas"
          visual={{ kind: 'capsules', points: [2100, 2600, 3100, 3620] }}
        />
        <KpiTile
          icon={<CalendarIcon />}
          label="Agenda ocupada"
          displayValue="74%"
          delta={6}
          subtitle="28h livres esta semana"
          visual={{ kind: 'ring', pct: 74 }}
        />
        <KpiTile
          icon={<ReceiptTextIcon />}
          label="Ticket médio"
          moneyValue={213}
          delta={4.2}
          subtitle="180 atendimentos no mês"
          visual={{ kind: 'sparkline', points: [188, 196, 205, 213] }}
        />
        <KpiTile
          icon={<UsersIcon />}
          label="Clientes & Retorno"
          displayValue="142"
          delta={8}
          subtitle="73% recorrentes · 38 novas"
          visual={{ kind: 'capsules', points: [98, 112, 128, 142] }}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.65fr_1fr]">
        <Tile variant="glass" className="p-5">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="text-title-sm font-semibold text-ink">Faturamento acumulado · Outubro</h3>
              <p className="text-meta text-ink-2">Comparativo com o mês anterior em cinza e previsão tracejada</p>
            </div>
            <span className="text-micro text-ink-3">Passe o mouse nos pontos</span>
          </div>
          <AreaTrajectoryChart
            totalDays={30}
            current={[
              { day: 1, value: 1400, dateLabel: '01 out' },
              { day: 6, value: 8900, dateLabel: '06 out' },
              { day: 12, value: 19400, dateLabel: '12 out' },
              { day: 18, value: 29100, dateLabel: '18 out' },
              { day: 24, value: 38420, dateLabel: '24 out' },
            ]}
            forecast={[
              { day: 24, value: 38420, dateLabel: '24 out' },
              { day: 27, value: 41600, dateLabel: '27 out' },
              { day: 30, value: 44180, dateLabel: '30 out' },
            ]}
            previous={[
              { day: 1, value: 1200 },
              { day: 6, value: 7800 },
              { day: 12, value: 17100 },
              { day: 18, value: 26400 },
              { day: 24, value: 34300 },
              { day: 30, value: 40500 },
            ]}
            todayBadgeLabel="R$ 38.420"
          />
        </Tile>

        <Tile variant="glass" className="p-5">
          <div className="mb-2">
            <h3 className="text-title-sm font-semibold text-ink">Para onde vai a receita</h3>
            <p className="text-meta text-ink-2">Divisão real sobre o faturamento bruto</p>
          </div>
          <RevenueSplitArc
            netValue={11420}
            marginPct={29.7}
            grossValue={38420}
            items={[
              { id: 'eq', label: 'Equipe e comissões', value: 17150, pct: 44.6, tone: 'purple-light' },
              { id: 'de', label: 'Despesas fixas + variáveis', value: 9850, pct: 25.6, tone: 'coral' },
              { id: 'lu', label: 'Lucro líquido do salão', value: 11420, pct: 29.7, tone: 'purple-dark' },
            ]}
          />
        </Tile>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Tile variant="solid" className="p-5">
          <div className="mb-3">
            <h3 className="text-title-sm font-semibold text-ink">Serviços · bruto vs ganho do salão</h3>
            <p className="text-meta text-ink-2">Quanto cada serviço faturou e quanto sobrou líquido</p>
          </div>
          <DualBarList
            items={[
              {
                id: 'm',
                label: 'Mechas + tonalização',
                subtitle: '34 atend.',
                grossValue: 9860,
                formattedGross: 'R$ 9.860',
                netSalonValue: 2960,
                netSalonLabel: 'R$ 2.960 salão (30%)',
              },
              {
                id: 'c',
                label: 'Corte feminino + escova',
                subtitle: '68 atend.',
                grossValue: 7480,
                formattedGross: 'R$ 7.480',
                netSalonValue: 3740,
                netSalonLabel: 'R$ 3.740 salão (50%)',
              },
            ]}
            footerLeft="Adicionais vendidos em 22% dos atendimentos"
            footerRight="R$ 3.680"
          />
        </Tile>

        <Tile variant="solid" className="p-5">
          <div className="mb-3">
            <h3 className="text-title-sm font-semibold text-ink">Clientes atendidas · últimos 6 meses</h3>
            <p className="text-meta text-ink-2">Cápsulas gêmeas: recorrentes vs novas</p>
          </div>
          <CapsuleBarChart
            mode="paired"
            primaryLegend="Recorrentes"
            secondaryLegend="Novas"
            items={[
              { id: 'mai', label: 'Mai', primaryValue: 86, secondaryValue: 22 },
              { id: 'jun', label: 'Jun', primaryValue: 92, secondaryValue: 25 },
              { id: 'jul', label: 'Jul', primaryValue: 95, secondaryValue: 29 },
              { id: 'ago', label: 'Ago', primaryValue: 98, secondaryValue: 31 },
              { id: 'set', label: 'Set', primaryValue: 101, secondaryValue: 34 },
              { id: 'out', label: 'Out', primaryValue: 104, secondaryValue: 38, active: true },
            ]}
          />
        </Tile>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Tile variant="solid" className="p-5">
          <div className="mb-3">
            <h3 className="text-title-sm font-semibold text-ink">Ocupação da agenda</h3>
          </div>
          <OccupancyHeatmap
            days={heatmapDays}
            hours={heatmapHours}
            maxPct={98}
            getValue={(d, h) => heatmapValues[`${d}:${h}`] ?? null}
            isIdleCell={(d, h) => (d === 2 || d === 3) && h >= 14 && h <= 16}
            idleWindow={{
              label: 'Terça e Quarta · 14h às 16h (33% ocupada)',
              potentialFormatted: '+R$ 2.400/mês',
            }}
            actionLabel="Criar campanha →"
            onAction={() => onAction('Campanha janela ociosa')}
          />
        </Tile>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
          <ProfessionalPerfCard
            name="Bruna Alves"
            specialty="Colorista"
            deltaPct={14}
            revenueFormatted="R$ 14.820"
            ticketFormatted="R$ 239"
            occupancyPct={84}
            returnPct={79}
          />
          <ProfessionalPerfCard
            name="Camila Souza"
            specialty="Cabelo e escova"
            deltaPct={9}
            revenueFormatted="R$ 10.640"
            ticketFormatted="R$ 166"
            occupancyPct={76}
            returnPct={71}
          />
        </div>
      </div>
    </section>
  )
}
