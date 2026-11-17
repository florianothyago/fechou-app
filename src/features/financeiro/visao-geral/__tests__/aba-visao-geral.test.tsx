// UI-FUND-03 AC-03.3: a tela só mostra o que a resposta traz.
import * as React from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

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
    expect(screen.getByText('−R$ 420')).toBeDefined()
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
    expect(screen.getByRole('img', { name: /Faturamento acumulado de R\$ 3\.210 até o dia 17; previsão de R\$ 5\.800/ })).toBeDefined()
  })
})
