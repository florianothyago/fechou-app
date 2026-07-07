/**
 * TDD — Testes do motor de comissao calcFatias
 *
 * Estes testes definem o CONTRATO da logica financeira.
 * Testam as funcoes reais exportadas: calcularFatias, calcularTaxaMaquininha,
 * calcularResultadoComissao, calcularComissaoAdicional, calcularFaturamentoBruto.
 */

import { describe, it, expect } from 'vitest'
import {
  calcularFatias,
  calcularTaxaMaquininha,
  calcularResultadoComissao,
  calcularComissaoAdicional,
  calcularFaturamentoBruto,
  getTaxaMaquininha,
} from '@/lib/calcFatias'

// ============================================================
// calcularFatias — divisao pura em 3 fatias
// ============================================================
describe('calcularFatias', () => {
  it('Preco cheio R$80, 20%A / 20%B / 60%C', () => {
    const result = calcularFatias(80, 20, 20, 60)
    expect(result.fatiaA).toBe(16)
    expect(result.fatiaB).toBe(16)
    expect(result.fatiaC).toBe(48)
  })

  it('100%A / 0%B / 0%C → Tudo pro salao', () => {
    const result = calcularFatias(100, 100, 0, 0)
    expect(result.fatiaA).toBe(100)
    expect(result.fatiaB).toBe(0)
    expect(result.fatiaC).toBe(0)
  })

  it('0%A / 0%B / 100%C → Tudo pro profissional', () => {
    const result = calcularFatias(50, 0, 0, 100)
    expect(result.fatiaA).toBe(0)
    expect(result.fatiaB).toBe(0)
    expect(result.fatiaC).toBe(50)
  })

  it('valor com centavos R$99,90, 10%A/30%B/60%C', () => {
    const result = calcularFatias(99.90, 10, 30, 60)
    expect(result.fatiaA).toBe(9.99)
    expect(result.fatiaB).toBe(29.97)
    expect(result.fatiaC).toBe(59.94)
    // Soma das fatias = valor
    expect(result.fatiaA + result.fatiaB + result.fatiaC).toBeCloseTo(99.90, 2)
  })

  it('valor zero → todas fatias zero', () => {
    const result = calcularFatias(0, 20, 20, 60)
    expect(result.fatiaA).toBe(0)
    expect(result.fatiaB).toBe(0)
    expect(result.fatiaC).toBe(0)
  })

  it('valor muito pequeno R$0.01', () => {
    const result = calcularFatias(0.01, 33, 33, 34)
    // 0.01 * 33% = 0.0033 → arredonda para 0 (Math.round(0.33))
    // Pode perder centavos em valores muito pequenos
    expect(result.fatiaA + result.fatiaB + result.fatiaC).toBeLessThanOrEqual(0.01)
  })
})

// ============================================================
// INVARIANTE GLOBAL: Soma das fatias = valor total
// ============================================================
describe('calcularFatias — Invariante: soma A+B+C = valor', () => {
  const casos = [
    { valor: 80, pA: 20, pB: 20, pC: 60 },
    { valor: 100, pA: 20, pB: 20, pC: 60 },
    { valor: 99.90, pA: 10, pB: 30, pC: 60 },
    { valor: 250, pA: 0, pB: 50, pC: 50 },
    { valor: 150, pA: 100, pB: 0, pC: 0 },
    { valor: 333.33, pA: 33, pB: 33, pC: 34 },
  ]

  it.each(casos)('R$$valor $pA/$pB/$pC', ({ valor, pA, pB, pC }) => {
    const result = calcularFatias(valor, pA, pB, pC)
    expect(result.fatiaA + result.fatiaB + result.fatiaC).toBeCloseTo(valor, 2)
  })
})

// ============================================================
// calcularTaxaMaquininha
// ============================================================
describe('calcularTaxaMaquininha', () => {
  it('dinheiro → R$0 taxa sobre R$100', () => {
    expect(calcularTaxaMaquininha(100, 'dinheiro')).toBe(0)
  })

  it('pix → R$0 taxa sobre R$100', () => {
    expect(calcularTaxaMaquininha(100, 'pix')).toBe(0)
  })

  it('debito → 1.99% sobre R$100 = R$1.99', () => {
    expect(calcularTaxaMaquininha(100, 'debito')).toBe(1.99)
  })

  it('credito_vista → 3.49% sobre R$100 = R$3.49', () => {
    expect(calcularTaxaMaquininha(100, 'credito_vista')).toBe(3.49)
  })

  it('credito_parcelado → 4.49% sobre R$100 = R$4.49', () => {
    expect(calcularTaxaMaquininha(100, 'credito_parcelado')).toBe(4.49)
  })

  it('taxa com centavos R$32 debito → R$0.64', () => {
    expect(calcularTaxaMaquininha(32, 'debito')).toBe(0.64)
  })

  it('forma desconhecida → 0', () => {
    expect(calcularTaxaMaquininha(100, 'bitcoin')).toBe(0)
  })

  it('valor zero → 0', () => {
    expect(calcularTaxaMaquininha(0, 'credito_parcelado')).toBe(0)
  })
})

// ============================================================
// getTaxaMaquininha — retorna percentual
// ============================================================
describe('getTaxaMaquininha', () => {
  it('retorna 1.99 para debito', () => {
    expect(getTaxaMaquininha('debito')).toBe(1.99)
  })
  it('retorna 0 para pix', () => {
    expect(getTaxaMaquininha('pix')).toBe(0)
  })
  it('retorna 0 para forma desconhecida', () => {
    expect(getTaxaMaquininha('cheque')).toBe(0)
  })
})

// ============================================================
// calcularResultadoComissao — resultado completo com taxa maquininha
// ============================================================
describe('calcularResultadoComissao', () => {
  it('R$80, 20/20/60, pix → A=16, B=16, C=48, lucroSalao=16, taxa=0', () => {
    const result = calcularResultadoComissao(80, 20, 20, 60, 'pix')
    expect(result.fatias.fatiaA).toBe(16)
    expect(result.fatias.fatiaB).toBe(16)
    expect(result.fatias.fatiaC).toBe(48)
    expect(result.totalProfissional).toBe(64) // B + C
    expect(result.taxaMaquininha).toBe(0)
    expect(result.lucroSalao).toBe(16) // A - taxa
  })

  it('R$80, 20/20/60, debito → taxa sobre valor total (80), lucro=A-taxa', () => {
    const result = calcularResultadoComissao(80, 20, 20, 60, 'debito')
    // calcularTaxaMaquininha calcula sobre o VALOR TOTAL, nao so fatia A
    // 80 * 1.99% = 1.592 → arredonda para 1.59
    expect(result.taxaMaquininha).toBe(1.59)
    expect(result.lucroSalao).toBeCloseTo(14.41, 2) // 16 - 1.59
  })

  it('R$100, 100/0/0, credito_parcelado → lucro = 100 - 4.49 = 95.51', () => {
    const result = calcularResultadoComissao(100, 100, 0, 0, 'credito_parcelado')
    expect(result.taxaMaquininha).toBe(4.49)
    expect(result.lucroSalao).toBe(95.51)
    expect(result.totalProfissional).toBe(0)
  })
})

// ============================================================
// calcularComissaoAdicional
// ============================================================
describe('calcularComissaoAdicional', () => {
  it('modo fixo → C = valorFixo, A = valor - valorFixo', () => {
    const result = calcularComissaoAdicional(25, 'fixo', undefined, undefined, 10)
    expect(result.fatiaA).toBe(15)
    expect(result.fatiaB).toBe(0)
    expect(result.fatiaC).toBe(10)
  })

  it('modo herda → usa regua do servico principal', () => {
    const reguaPrincipal = { percentualA: 20, percentualB: 20, percentualC: 60 }
    const result = calcularComissaoAdicional(30, 'herda', reguaPrincipal)
    expect(result.fatiaA).toBe(6)
    expect(result.fatiaB).toBe(6)
    expect(result.fatiaC).toBe(18)
  })

  it('mode proprio → usa regua do adicional', () => {
    const reguaAdicional = { percentualA: 50, percentualB: 10, percentualC: 40 }
    const result = calcularComissaoAdicional(100, 'proprio', undefined, reguaAdicional)
    expect(result.fatiaA).toBe(50)
    expect(result.fatiaB).toBe(10)
    expect(result.fatiaC).toBe(40)
  })

  it('modo desconhecido → fallback proprio (100% salao)', () => {
    const result = calcularComissaoAdicional(50, 'qualquer', undefined, undefined)
    expect(result.fatiaA).toBe(50)
    expect(result.fatiaB).toBe(0)
    expect(result.fatiaC).toBe(0)
  })

  it('modo fixo sem valorFixo → C = 0, A = valor', () => {
    const result = calcularComissaoAdicional(20, 'fixo', undefined, undefined, undefined)
    expect(result.fatiaA).toBe(20)
    expect(result.fatiaC).toBe(0)
  })
})

// ============================================================
// calcularFaturamentoBruto
// ============================================================
describe('calcularFaturamentoBruto', () => {
  it('soma apenas itens finalizados e geraFinanceiro=true', () => {
    const itens = [
      { valor: 80, geraFinanceiro: true, status: 'finalizado' },
      { valor: 50, geraFinanceiro: true, status: 'finalizado' },
      { valor: 30, geraFinanceiro: false, status: 'finalizado' }, // sublocada
      { valor: 20, geraFinanceiro: true, status: 'agendado' },   // pendente
    ]
    expect(calcularFaturamentoBruto(itens)).toBe(130)
  })

  it('lista vazia → 0', () => {
    expect(calcularFaturamentoBruto([])).toBe(0)
  })

  it('nenhum finalizado → 0', () => {
    const itens = [
      { valor: 80, geraFinanceiro: true, status: 'agendado' },
      { valor: 50, geraFinanceiro: true, status: 'cancelado' },
    ]
    expect(calcularFaturamentoBruto(itens)).toBe(0)
  })
})