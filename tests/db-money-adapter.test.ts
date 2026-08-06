import { describe, expect, it } from 'vitest'
import { denormalizeResult, normalizeArgs } from '@/lib/db'

describe('adaptador de valores monetarios do Prisma', () => {
  it('normaliza dinheiro em centavos e percentuais em basis points', () => {
    expect(normalizeArgs({ data: { preco: 12.34, percentualA: 25.5 } })).toEqual({
      data: { preco: 1234, percentualA: 2550 },
    })
  })

  it('preserva Date durante a normalizacao e a resposta', () => {
    const date = new Date('2026-08-04T12:00:00.000Z')
    const normalized = normalizeArgs({ data: { dataHora: date, valor: 10 } }) as { data: Record<string, unknown> }
    const denormalized = denormalizeResult({ dataHora: date, valor: 1000 }) as Record<string, unknown>

    expect(normalized.data.dataHora).toBe(date)
    expect(denormalized.dataHora).toBe(date)
    expect(denormalized.valor).toBe(10)
  })
})
