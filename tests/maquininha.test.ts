/**
 * TDD — Testes especificos para taxa de maquininha
 * Usa as funcoes puras de calcFatias
 */

import { describe, it, expect } from 'vitest'
import { calcularTaxaMaquininha, calcularResultadoComissao, getTaxaMaquininha } from '@/lib/calcFatias'

describe('calcularTaxaMaquininha', () => {
  it('dinheiro R$100 → taxa 0', () => {
    const taxa = calcularTaxaMaquininha(100, 'dinheiro')
    expect(taxa).toBe(0)
  })

  it('pix R$100 → taxa 0', () => {
    const taxa = calcularTaxaMaquininha(100, 'pix')
    expect(taxa).toBe(0)
  })

  it('debito R$100 → R$1.99', () => {
    expect(calcularTaxaMaquininha(100, 'debito')).toBe(1.99)
  })

  it('credito_vista R$100 → R$3.49', () => {
    expect(calcularTaxaMaquininha(100, 'credito_vista')).toBe(3.49)
  })

  it('credito_parcelado R$100 → R$4.49', () => {
    expect(calcularTaxaMaquininha(100, 'credito_parcelado')).toBe(4.49)
  })

  it('forma desconhecida → 0', () => {
    expect(calcularTaxaMaquininha(100, 'bitcoin')).toBe(0)
  })

  it('valor 0 → 0', () => {
    expect(calcularTaxaMaquininha(0, 'credito_parcelado')).toBe(0)
  })
})

describe('getTaxaMaquininha — percentuais', () => {
  it('debito = 1.99%', () => expect(getTaxaMaquininha('debito')).toBe(1.99))
  it('credito_vista = 3.49%', () => expect(getTaxaMaquininha('credito_vista')).toBe(3.49))
  it('credito_parcelado = 4.49%', () => expect(getTaxaMaquininha('credito_parcelado')).toBe(4.49))
  it('pix = 0%', () => expect(getTaxaMaquininha('pix')).toBe(0))
  it('dinheiro = 0%', () => expect(getTaxaMaquininha('dinheiro')).toBe(0))
})

describe('calcularResultadoComissao — impacto da maquininha no lucro', () => {
  it('lucroSalao liquido = A - taxa', () => {
    const r = calcularResultadoComissao(80, 20, 20, 60, 'debito')
    expect(r.fatias.fatiaA).toBe(16)
    // calcularTaxaMaquininha(80, 'debito') = 80 * 1.99% = 1.592 → 1.59
    expect(r.taxaMaquininha).toBe(1.59)
    expect(r.lucroSalao).toBeCloseTo(14.41, 2) // 16 - 1.59
  })

  it('dinheiro/pix: lucroSalao = fatia A integral', () => {
    for (const forma of ['dinheiro', 'pix']) {
      const r = calcularResultadoComissao(80, 20, 20, 60, forma)
      expect(r.taxaMaquininha).toBe(0)
      expect(r.lucroSalao).toBe(r.fatias.fatiaA)
    }
  })

  it('credito_parcelado: maior impacto na fatia A', () => {
    const r = calcularResultadoComissao(200, 30, 10, 60, 'credito_parcelado')
    expect(r.taxaMaquininha).toBeCloseTo(8.98, 2) // 200 * 4.49%
    expect(r.lucroSalao).toBeCloseTo(51.02, 2)   // 60 - 8.98
  })

  it('totalProfissional nunca e afetado pela maquininha', () => {
    const pix = calcularResultadoComissao(100, 20, 20, 60, 'pix')
    const cartao = calcularResultadoComissao(100, 20, 20, 60, 'credito_parcelado')
    expect(pix.totalProfissional).toBe(cartao.totalProfissional)
  })
})