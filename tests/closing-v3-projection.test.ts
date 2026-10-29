import { describe, expect, it } from 'vitest'
import { projectClosingPreview, projectClosingReceipt } from '@/modules/financeiro/application/use-cases/ClosingProjection'

const preview = { agendamentoId: 'a', unit: 'BRL' as const, valorServicos: 100, valorTotal: 110, valorGorjeta: 10, descontoAplicado: 0, previewVersion: 'pv1', distribuicao: { salao: 40, profissionais: [{ profissionalId: 'p', valor: 50 }, { profissionalId: 'q', valor: 20 }] } }
const receipt = { agendamentoId: 'a', status: 'finalizado', valorTotal: 110, valorCheio: 100, descontoAplicado: 0, gorjeta: 10, formaPagamento: 'pix', reguaUsada: 'r', comissao: { fatiaA: 40, fatiaB: 20, fatiaC: 40, totalProfissional: 70, lucroSalao: 40 }, previewVersion: 'pv1' }

describe('projeção de fechamento v3', () => {
  it('limita a prévia ao papel e à própria parcela', () => {
    expect(projectClosingPreview(preview, 'gestor', null)).toEqual(preview)
    expect(projectClosingPreview(preview, 'profissional', 'p')).toEqual({ agendamentoId: 'a', unit: 'BRL', valorTotal: 110, descontoAplicado: 0, valorGorjeta: 10, minhaParte: 50, previewVersion: 'pv1' })
    expect(projectClosingPreview(preview, 'recepcionista', null)).toEqual({ agendamentoId: 'a', unit: 'BRL', valorTotal: 110, descontoAplicado: 0, valorGorjeta: 10, previewVersion: 'pv1' })
  })
  it('projeta recibo sem expor divisão e omite campos legados indeterminados', () => {
    expect(projectClosingReceipt(receipt, 'gestor', undefined)).toEqual(receipt)
    expect(projectClosingReceipt(receipt, 'profissional', 50)).toEqual({ agendamentoId: 'a', unit: 'BRL', valorTotal: 110, descontoAplicado: 0, valorGorjeta: 10, minhaParte: 50, previewVersion: 'pv1' })
    const { previewVersion: _, ...legacy } = receipt
    expect(projectClosingReceipt(legacy, 'profissional', undefined)).toEqual({ agendamentoId: 'a', unit: 'BRL', valorTotal: 110, descontoAplicado: 0, valorGorjeta: 10 })
    expect(projectClosingReceipt(receipt, 'recepcionista', 50)).toEqual({ agendamentoId: 'a', unit: 'BRL', valorTotal: 110, descontoAplicado: 0, valorGorjeta: 10, previewVersion: 'pv1' })
  })
})
