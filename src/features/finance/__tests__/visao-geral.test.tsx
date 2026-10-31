import * as React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { AbaVisaoGeral } from '../visao-geral/aba-visao-geral'

vi.mock('../visao-geral/use-visao-geral', () => ({
  useVisaoGeral: () => ({
    data: {
      periodo: {
        de: '2026-10-01',
        ate: '2026-10-31',
        basis: 'appointment-civil',
        timeZone: 'America/Sao_Paulo',
      },
      indicadores: {
        faturamento: 38420,
        ticketMedio: 93.25,
        atendimentos: 268,
        ocupacaoPct: 71,
        resultado: 11140,
        variacaoPct: {
          faturamento: 8,
          ticketMedio: 4.5,
          atendimentos: 6.3,
          ocupacaoPct: -2,
        },
      },
      acumulado: [
        { data: '2026-10-01', realizado: 1120, previsto: null },
        { data: '2026-10-28', realizado: 38420, previsto: null },
        { data: '2026-10-31', realizado: null, previsto: 42480 },
      ],
      meta: 45000,
      servicos: [
        { servico: { id: 's1', nome: 'Coloração' }, faturamento: 9860, atendimentos: 32 },
        { servico: { id: 's2', nome: 'Corte feminino' }, faturamento: 8240, atendimentos: 45 },
      ],
      profissionais: [
        { profissional: { id: 'p1', nome: 'Bruna' }, faturamento: 17220, atendimentos: 80, ocupacaoPct: 82 },
      ],
      clientes: { novas: 61, retorno: 207, sumidas: 13 },
      ocupacaoPorHora: [{ diaSemana: 2, hora: 14, pct: 38 }],
      despesasPorTipo: { fixa: 4200, variavel: 1980 },
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}))

describe('AbaVisaoGeral', () => {
  it('renderiza os 5 KPIs do topo e as 4 seções principais', () => {
    const qc = new QueryClient()
    render(
      <QueryClientProvider client={qc}>
        <AbaVisaoGeral salaoId="s1" hoje="2026-10-28" />
      </QueryClientProvider>,
    )

    // KPIs
    expect(screen.getAllByText('Faturamento').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('Ticket médio')).toBeDefined()
    expect(screen.getAllByText('Lucro do salão').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('Agenda ocupada')).toBeDefined()
    expect(screen.getByText('Voltam no ritmo')).toBeDefined()

    // Seções
    expect(screen.getByText('Serviços e equipe')).toBeDefined()
    expect(screen.getByText('Clientes')).toBeDefined()
    expect(screen.getByText('Agenda e custos')).toBeDefined()
  })

  it('permite alternar entre visualização gráfica e tabela', () => {
    const qc = new QueryClient()
    render(
      <QueryClientProvider client={qc}>
        <AbaVisaoGeral salaoId="s1" hoje="2026-10-28" />
      </QueryClientProvider>,
    )

    const btnTabela = screen.getByRole('button', { name: /Ver como tabela/i })
    fireEvent.click(btnTabela)

    expect(screen.getByText('Dia de outubro')).toBeDefined()
    expect(screen.getByText('31 (previsão)')).toBeDefined()
  })
})
