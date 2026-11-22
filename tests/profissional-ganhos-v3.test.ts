import { describe, expect, it } from 'vitest'
import { montarGanhos, janelaGanhos } from '@/modules/financeiro/application/use-cases/GanhosProfissional'
import { ValidationError } from '@/shared/errors/domain-errors'

describe('ganhos da profissional', () => {
  it('usa calendário civil, com semanas de segunda a domingo e mês inteiro', () => {
    expect(janelaGanhos('semana', '2026-11-01')).toEqual({ de: '2026-10-26', ate: '2026-11-01' })
    expect(janelaGanhos('mes', '2024-02-10')).toEqual({ de: '2024-02-01', ate: '2024-02-29' })
  })
  it('recusa datas civis inexistentes com erro de validação', () => {
    expect(() => janelaGanhos('dia', '2026-02-30')).toThrow(ValidationError)
  })
  it('projeta comissão e gorjeta sem expor divisão nem valores de outras profissionais', () => {
    const appointment = { id: 'a', profissionalId: 'p', cliente: { id: 'c', nome: 'Cliente' }, servico: { id: 's', nome: 'Serviço' }, pagamento: { dataPagamento: new Date('2026-10-28T15:00:00Z'), valorGorjeta: 10 } }
    const out = montarGanhos({ de: '2026-10-28', ate: '2026-10-28' }, 'America/Sao_Paulo', 'p', [
      { valor: -70, tipoMovimento: 'comissao_profissional', agendamento: appointment },
    ], 40)
    expect(out).toMatchObject({ total: 70, comissoes: 60, gorjetas: 10, atendimentos: 1, saldoAPagar: 40 })
    expect(Object.keys(out.recibos[0]).sort()).toEqual(['agendamentoId', 'cliente', 'data', 'gorjeta', 'minhaParte', 'servico'])
  })
  it('soma a própria parte e gorjeta recebidas, incluindo estorno compensatório', () => {
    const appointment = { id: 'a', profissionalId: 'p', cliente: { id: 'c', nome: 'Cliente' }, servico: { id: 's', nome: 'Serviço' }, pagamento: { dataPagamento: new Date('2026-10-28T02:00:00Z'), valorGorjeta: 10 } }
    const out = montarGanhos({ de: '2026-10-27', ate: '2026-10-28' }, 'America/Sao_Paulo', 'p', [
      { valor: -60, tipoMovimento: 'comissao_profissional', agendamento: appointment },
      { valor: 60, tipoMovimento: 'estorno', agendamento: appointment },
      { valor: -30, tipoMovimento: 'comissao_profissional', agendamento: { ...appointment, id: 'b', profissionalId: 'outro', pagamento: { ...appointment.pagamento, valorGorjeta: 100 } } },
    ], 30)
    expect(out.total).toBe(30)
    expect(out.comissoes).toBe(30)
    expect(out.gorjetas).toBe(0)
    expect(out.serie).toEqual([{ data: '2026-10-27', total: 30 }, { data: '2026-10-28', total: 0 }])
    expect(out.recibos).toHaveLength(1)
    expect(out.recibos[0]).toMatchObject({ agendamentoId: 'b', minhaParte: 30, gorjeta: 0, data: '2026-10-27T23:00' })
  })
})


describe('previsão de ganhos até o fim do dia', () => {
  it('calcula previstoRestanteHoje sem inflar quando não há agendamentos abertos', async () => {
    const { calcularPrevisaoHoje } = await import('@/modules/financeiro/application/use-cases/GanhosProfissional')
    expect(calcularPrevisaoHoje(95, 2, [])).toEqual({
      previstoRestanteHoje: 0,
      previsaoAteFimDoDia: 95,
      atendimentosTotaisDia: 2,
    })
    expect(
      calcularPrevisaoHoje(95, 2, [
        { precoServico: 200, percentualComissao: 50 },
        { precoServico: 100, percentualComissao: 40 },
      ]),
    ).toEqual({
      previstoRestanteHoje: 140,
      previsaoAteFimDoDia: 235,
      atendimentosTotaisDia: 4,
    })
  })
})
