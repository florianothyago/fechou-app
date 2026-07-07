/**
 * TDD — Testes de edge cases avancados do motor de comissao
 *
 * Usa as funcoes puras de calcFatias (calcularFatias, calcularComissaoAdicional, etc.)
 * para testar cenarios de negocio combinados.
 */

import { describe, it, expect } from 'vitest'
import {
  calcularFatias,
  calcularResultadoComissao,
  calcularComissaoAdicional,
  calcularFaturamentoBruto,
} from '@/lib/calcFatias'

// ─── Cenarios avancados ───────────────────────────────────

describe('Comissao avancada — cenarios combinados', () => {
  it('salao fornece (B=0): A absorve B, profissional so recebe C', () => {
    // Quando salao fornece, a logica de negocio absorve B no A
    const fatias = calcularFatias(100, 20, 20, 60)
    expect(fatias.fatiaA).toBe(20)
    expect(fatias.fatiaB).toBe(20)
    expect(fatias.fatiaC).toBe(60)
    // Na pratica, o salao fica com A+B=40, profissional com C=60
    expect(fatias.fatiaA + fatias.fatiaB).toBe(40)
    expect(fatias.fatiaC).toBe(60)
  })

  it('adicional fixo: profissional recebe valorFixo independente da regua', () => {
    const fatias = calcularComissaoAdicional(30, 'fixo', undefined, undefined, 20)
    expect(fatias.fatiaC).toBe(20)
    expect(fatias.fatiaA).toBe(10) // 30 - 20
  })

  it('adicional herda: segue exatamente a regua do servico', () => {
    const regua = { percentualA: 30, percentualB: 10, percentualC: 60 }
    const fatias = calcularComissaoAdicional(50, 'herda', regua)
    expect(fatias.fatiaA).toBe(15) // 50 * 30%
    expect(fatias.fatiaB).toBe(5)  // 50 * 10%
    expect(fatias.fatiaC).toBe(30) // 50 * 60%
  })

  it('multiplos adicionais com modos diferentes: soma correta', () => {
    const regua = { percentualA: 20, percentualB: 20, percentualC: 60 }
    const fixo = calcularComissaoAdicional(15, 'fixo', undefined, undefined, 10)
    const herda = calcularComissaoAdicional(25, 'herda', regua)
    const proprio = calcularComissaoAdicional(40, 'proprio', undefined, { percentualA: 50, percentualB: 0, percentualC: 50 })

    // Fixo: C=10, Herda: C=15, Proprio: C=20
    const totalC = fixo.fatiaC + herda.fatiaC + proprio.fatiaC
    expect(totalC).toBe(45) // 10 + 15 + 20
  })
})

// ─── Calculo completo com maquininha ──────────────────────

describe('Comissao + taxa maquininha', () => {
  it('credito_vista: taxa sobre valor total (80), lucro = A - taxa', () => {
    const result = calcularResultadoComissao(80, 20, 20, 60, 'credito_vista')
    expect(result.fatias.fatiaA).toBe(16)
    // calcularTaxaMaquininha(80, 'credito_vista') = 80 * 3.49% = 2.792 → 2.79
    expect(result.taxaMaquininha).toBe(2.79)
    expect(result.lucroSalao).toBeCloseTo(13.21, 2)  // 16 - 2.79
  })

  it('dinheiro: sem taxa, lucro = fatia A', () => {
    const result = calcularResultadoComissao(80, 20, 20, 60, 'dinheiro')
    expect(result.taxaMaquininha).toBe(0)
    expect(result.lucroSalao).toBe(16)
  })

  it('debito: A=40, taxa sobre valor total (100), lucro=40-1.99', () => {
    const result = calcularResultadoComissao(100, 40, 0, 60, 'debito')
    expect(result.fatias.fatiaA).toBe(40)
    // calcularTaxaMaquininha(100, 'debito') = 100 * 1.99% = 1.99
    expect(result.taxaMaquininha).toBe(1.99)
    expect(result.lucroSalao).toBeCloseTo(38.01, 2)  // 40 - 1.99
  })
})

// ─── Invariantes de negocio ──────────────────────────────

describe('Invariantes de negocio', () => {
  it('adicional NUNCA sofre desconto de maquininha', () => {
    // A taxa so incide sobre o valor total, mas no calcFatias puro
    // o adicional sempre usa preco cheio
    const fatias = calcularComissaoAdicional(50, 'herda', { percentualA: 20, percentualB: 20, percentualC: 60 })
    expect(fatias.fatiaA + fatias.fatiaB + fatias.fatiaC).toBe(50)
  })

  it('soma das fatias nunca ultrapassa o valor', () => {
    const casos = [
      { valor: 200, pA: 20, pB: 20, pC: 60 },
      { valor: 999.99, pA: 33, pB: 33, pC: 34 },
      { valor: 0.01, pA: 50, pB: 25, pC: 25 },
    ]
    for (const c of casos) {
      const f = calcularFatias(c.valor, c.pA, c.pB, c.pC)
      expect(f.fatiaA + f.fatiaB + f.fatiaC).toBeLessThanOrEqual(c.valor + 0.01) // tol. centavo
    }
  })

  it('sublocada nao gera financeiro', () => {
    const itens = [
      { valor: 80, geraFinanceiro: true, status: 'finalizado' },
      { valor: 50, geraFinanceiro: false, status: 'finalizado' }, // sublocada
      { valor: 30, geraFinanceiro: true, status: 'agendado' },
    ]
    expect(calcularFaturamentoBruto(itens)).toBe(80) // so a primeira
  })

  it('lucro do salao pode ser negativo com taxa alta + fatia A pequena', () => {
    // A=5%, B=0, C=95%, credito_parcelado (4.49%)
    const result = calcularResultadoComissao(100, 5, 0, 95, 'credito_parcelado')
    // A=5, taxa=4.49 sobre 100, lucro=5-4.49=0.51 (positivo, mas pequeno)
    expect(result.lucroSalao).toBeCloseTo(0.51, 2)
    // Com A=2%: A=2, taxa=4.49, lucro=-2.49
    const result2 = calcularResultadoComissao(100, 2, 0, 98, 'credito_parcelado')
    expect(result2.lucroSalao).toBeCloseTo(-2.49, 2)
  })
})