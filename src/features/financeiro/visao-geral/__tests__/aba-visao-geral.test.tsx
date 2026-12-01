// UI-FUND-03 AC-03.3: a tela só mostra o que a resposta traz.
import '@testing-library/jest-dom/vitest'
import * as React from 'react'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { VisaoGeral } from '../api/visao-geral'
import { AbaVisaoGeral } from '../screens/aba-visao-geral'

const chamadas: string[] = []
let resultado: Record<string, unknown> = {}

vi.mock('../hooks/use-visao-geral', () => ({
  useVisaoGeral: (_s: string, periodo: string) => {
    chamadas.push(periodo)
    return resultado
  },
}))

const base = (): VisaoGeral => ({
  periodo: { de: '2026-10-01', ate: '2026-10-31', basis: 'appointment-civil', timeZone: 'America/Sao_Paulo' },
  indicadores: {
    faturamento: 3210, ticketMedio: 107, atendimentos: 30, ocupacaoPct: 55, resultado: 1500,
    variacaoPct: { faturamento: 12, ticketMedio: -3.5, atendimentos: null, ocupacaoPct: 0 },
  },
  acumulado: [
    { data: '2026-10-01', realizado: 200, previsto: null },
    { data: '2026-10-17', realizado: 3210, previsto: null },
    { data: '2026-10-31', realizado: null, previsto: 5800 },
  ],
  meta: null,
  servicos: [{ servico: { id: 's1', nome: 'Escova' }, faturamento: 2100, atendimentos: 21 }],
  profissionais: [{ profissional: { id: 'p1', nome: 'Rita' }, faturamento: 3210, atendimentos: 30, ocupacaoPct: 55 }],
  clientes: { novas: 4, retorno: 9, sumidas: 2 },
  ocupacaoPorHora: [{ diaSemana: 2, hora: 9, pct: 40 }],
  despesasPorTipo: { fixa: 800, variavel: 200 },
})

const pronto = (data: VisaoGeral) => ({ status: 'success', fetchStatus: 'idle', data, error: null, dataUpdatedAt: 1, isPlaceholderData: false, refetch: vi.fn() })
const montar = (data: VisaoGeral) => {
  resultado = pronto(data)
  return render(<AbaVisaoGeral salaoId="s1" hoje="2026-10-17" />)
}

describe('AbaVisaoGeral — só dados reais', () => {
  beforeEach(() => { chamadas.length = 0 })
  afterEach(cleanup)

  it('mostra os valores da resposta e nenhum número fixo antigo', () => {
    const { container } = montar(base())
    const texto = container.textContent ?? ''
    for (const v of ['R$ 3.210', 'R$ 107', 'R$ 1.500', '55%', 'R$ 5.800', 'Escova', 'Rita', '1 a 31 out', 'comparando com setembro']) {
      expect(texto).toContain(v)
    }
    for (const falso of ['45.000', '38.420', '11.140', 'Voltam no ritmo', 'Coloração', 'Aluguel', 'Divulgar', 'Criar campanha', '71%', '64%']) {
      expect(texto).not.toContain(falso)
    }
  })

  it('C1: sem meta não há texto de meta', () => {
    montar(base())
    expect(screen.queryByText('Meta')).toBeNull()
    expect(screen.getByText('Deve fechar em')).toBeDefined()
  })

  it('C6: período sem atendimento mostra vazios, nunca números inventados', () => {
    const d = base()
    d.indicadores = { ...d.indicadores, faturamento: 0, atendimentos: 0, ticketMedio: 0, resultado: 0 }
    d.acumulado = [{ data: '2026-10-01', realizado: 0, previsto: null }]
    d.servicos = []
    d.profissionais = []
    montar(d)
    expect(screen.getByText('Nenhum atendimento finalizado neste período')).toBeDefined()
    expect(screen.getByText('Nenhum serviço finalizado neste período')).toBeDefined()
    expect(screen.getByText('Nenhuma profissional atendeu neste período')).toBeDefined()
  })

  it('C8: queda tem seta e texto, não só cor', () => {
    montar(base())
    expect(screen.getByText('−3,5%')).toBeDefined()
    expect(screen.getAllByText('queda de').length).toBeGreaterThan(0)
    expect(screen.getAllByText('sem comparação').length).toBeGreaterThan(0)
  })

  it('C9: resultado negativo com sinal', () => {
    const d = base()
    d.indicadores.resultado = -420
    montar(d)
    expect(screen.getAllByText('−R$ 420').length).toBeGreaterThanOrEqual(1)
  })

  it('C15, C16: sem despesa e sem horário de funcionamento', () => {
    const d = base()
    d.despesasPorTipo = { fixa: 0, variavel: 0 }
    d.ocupacaoPorHora = []
    montar(d)
    expect(screen.getByText('Nenhuma despesa lançada')).toBeDefined()
    expect(screen.getByText('Sem horários de funcionamento no período')).toBeDefined()
  })

  it('C14: despesa com faturamento zero não calcula porcentagem', () => {
    const d = base()
    d.indicadores.faturamento = 0
    montar(d)
    expect(screen.queryByText(/do faturamento/)).toBeNull()
  })

  it('C19, C20: top 7 serviços + resto; nome completo no title', () => {
    const d = base()
    const longo = 'Coloração completa com tratamento de reconstrução capilar profunda'
    d.servicos = Array.from({ length: 20 }, (_, i) => ({ servico: { id: `s${i}`, nome: i === 0 ? longo : `Serviço ${i}` }, faturamento: 1000 - i, atendimentos: 1 }))
    montar(d)
    expect(screen.getByText(/e mais 13 serviços/)).toBeDefined()
    expect(screen.getByTitle(longo)).toBeDefined()
  })

  it('C22: erro de leitura mostra mensagem e tentar de novo, nunca R$ 0', () => {
    resultado = { status: 'error', fetchStatus: 'idle', data: undefined, error: new Error('x'), dataUpdatedAt: 0, isPlaceholderData: false, refetch: vi.fn() }
    const { container } = render(<AbaVisaoGeral salaoId="s1" hoje="2026-10-17" />)
    expect(screen.getByText('Não foi possível carregar a visão geral')).toBeDefined()
    expect(container.textContent).not.toContain('R$ 0')
  })

  it('C23: trocar para Ano pede o ano e mantém o dado anterior visível', () => {
    montar(base())
    resultado = { ...pronto(base()), fetchStatus: 'fetching', isPlaceholderData: true }
    fireEvent.click(screen.getByRole('radio', { name: 'Ano' }))
    expect(chamadas.at(-1)).toBe('ano')
    expect(within(document.body).getAllByText('R$ 3.210').length).toBeGreaterThan(0)
    expect(screen.getByText('comparando com setembro')).toBeDefined()
    expect(screen.getByText(/Faturamento acumulado/)).toBeDefined()
  })

  it('gráficos dizem o valor no aria-label', () => {
    montar(base())
    expect(screen.getByRole('group', { name: /Faturamento acumulado de R\$ 3\.210 até o dia 17; previsão de R\$ 5\.800/ })).toBeDefined()
  })

  it('renderiza os blocos analíticos enriquecidos: divisão da receita, líquido por serviço, origens, perdas e janela ociosa', () => {
    const d: VisaoGeral = {
      ...base(),
      indicadores: {
        ...base().indicadores,
        retornoPct: 73,
        horasLivresRestantes: 28,
        series: { resultado: [300, 400, 350, 450], ticketMedio: [100, 105, 107, 110], retorno: [65, 68, 70, 73] },
      },
      divisaoReceita: {
        faturamentoBruto: 3210,
        comissoesEquipe: 710,
        aluguelSublocadas: 0,
        despesasFixas: 800,
        despesasVariaveis: 200,
        resultadoSalao: 1500,
        margemPct: 46.7,
      },
      servicos: [
        { servico: { id: 's1', nome: 'Escova' }, faturamento: 2100, atendimentos: 21, liquidoSalao: 1050, margemSalaoPct: 50 },
      ],
      adicionaisResumo: { percentualAtendimentos: 25, faturamentoTotal: 320 },
      profissionais: [
        {
          profissional: { id: 'p1', nome: 'Rita' },
          especialidade: 'Escovista',
          faturamento: 3210,
          atendimentos: 30,
          ocupacaoPct: 55,
          ticketMedio: 107,
          retornoPct: 80,
          variacaoPct: 12,
        },
      ],
      clientes: {
        novas: 4,
        retorno: 9,
        sumidas: 2,
        serieMensal: [{ mes: '2026-10', recorrentes: 9, novas: 4 }],
        porOrigem: [{ origem: 'instagram', quantidade: 3, pct: 75 }],
        perdas: {
          faltasQtd: 2,
          faltasValor: 240,
          canceladosQtd: 1,
          canceladosValor: 90,
          clientesReincidentesQtd: 1,
          faltasReincidentesQtd: 2,
        },
      },
      despesasPorCategoria: [{ categoria: 'Aluguel', tipo: 'fixa', valor: 800, pct: 80 }],
      janelaOciosa: { rotulo: 'Terça · 14h às 16h (30% ocupada)', ocupacaoPct: 30, potencialReais: 1200, diaSemana: 2, horaInicio: 14, horaFim: 16 },
    }
    montar(d)
    expect(screen.getByText('Para onde vai a receita')).toBeInTheDocument()
    expect(screen.getByText('R$ 1.050 salão (50%)')).toBeInTheDocument()
    expect(screen.getByText(/Adicionais vendidos em 25%/)).toBeInTheDocument()
    expect(screen.getByText('Escovista')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'voltam: 80%' })).toBeInTheDocument()
    expect(screen.getByText('De onde vieram as novas')).toBeInTheDocument()
    expect(screen.getByText('Instagram')).toBeInTheDocument()
    expect(screen.getByText('Perdas · faltas e cancelamentos')).toBeInTheDocument()
    expect(screen.getByText('Aluguel')).toBeInTheDocument()
    expect(screen.getByText(/Terça · 14h às 16h/)).toBeInTheDocument()
    const ctaCampanha = screen.getByRole('link', { name: 'Ver clientes para chamar →' })
    expect(ctaCampanha).toHaveAttribute('href', '/clientes')
  })

  it('alinha precisão inteira no RevenueSplitArc, inclui aluguel de sublocadas e trata prejuízo líquido sem R$ 0 falso', () => {
    const d: VisaoGeral = {
      ...base(),
      indicadores: { ...base().indicadores, resultado: -500.49 },
      divisaoReceita: {
        faturamentoBruto: 1000,
        comissoesEquipe: 500,
        aluguelSublocadas: 300,
        despesasFixas: 900,
        despesasVariaveis: 400.49,
        resultadoSalao: -500.49,
        margemPct: -50.1,
      },
    }
    montar(d)
    expect(screen.getByText('Aluguel de sublocadas (+)')).toBeInTheDocument()
    expect(screen.getAllByText('Prejuízo líquido').length).toBeGreaterThanOrEqual(2)
    expect(screen.getAllByText('−R$ 500').length).toBeGreaterThanOrEqual(2)
  })
})
