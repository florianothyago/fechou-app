import { describe, expect, it, vi } from 'vitest'
import type { PrismaClient } from '@prisma/client'
import { PrismaFinanceiroRepository } from '@/modules/financeiro/infrastructure/PrismaFinanceiroRepository'
import { getFinancialHistoryWindow } from '@/modules/financeiro/domain/historico/financial-series'

const ctx = { salonId: 's', userId: 'u', role: 'gestor' as const, profissionalId: null }
describe('FIN-D corte do financeiro', () => {
  it('usa hoje civil do salão na janela de competência sem deslocar o armazenamento da agenda', () => {
    const window = getFinancialHistoryWindow({}, new Date('2026-11-01T02:30:00Z'), 'America/Sao_Paulo')
    expect(window.period).toEqual({ fromInclusive: '2026-10-25', toExclusive: '2026-11-01', basis: 'appointment-civil', timeZone: 'America/Sao_Paulo' })
    expect(window.start.toISOString()).toBe('2026-10-25T00:00:00.000Z')
    expect(window.end.toISOString()).toBe('2026-11-01T00:00:00.000Z')
  })
  it('dois salões têm datas civis distintas no mesmo instante', () => {
    const now = new Date('2026-11-01T03:30:00Z')
    expect(getFinancialHistoryWindow({}, now, 'America/Sao_Paulo').period.toExclusive).toBe('2026-11-02')
    expect(getFinancialHistoryWindow({}, now, 'America/Manaus').period.toExclusive).toBe('2026-11-01')
  })
  it.each([
    ['America/Sao_Paulo', '2026-11-01T03:00:00.000Z', '2026-11-02T03:00:00.000Z'],
    ['America/Manaus', '2026-11-01T04:00:00.000Z', '2026-11-02T04:00:00.000Z'],
  ])('separa dia de liquidação e mês de competência em %s', async (timeZone, start, end) => {
    const payments = vi.fn().mockImplementation(async (query: { where: { dataPagamento?: unknown } }) => query.where.dataPagamento ? [] : [{ valorServicos: 100 }])
    const client = {
      salon: { findFirst: vi.fn().mockResolvedValue({ timeZone }) },
      pagamento: { findMany: payments }, profissional: { findMany: vi.fn().mockResolvedValue([]) },
    } as unknown as PrismaClient
    const out = await new PrismaFinanceiroRepository(client).resumo(ctx, { data: '2026-11-01', ano: '2026', mes: '11' })
    expect(out.faturamentoBruto).toBe(0)
    expect(out.mes.faturamentoBruto).toBe(100)
    expect(payments.mock.calls[0][0].where.dataPagamento).toEqual({ gte: new Date(start), lt: new Date(end) })
    expect(payments.mock.calls[1][0].where).not.toHaveProperty('dataPagamento')
    expect(payments.mock.calls[1][0].where.agendamento.dataHora).toEqual({ gte: new Date('2026-11-01T00:00:00Z'), lt: new Date('2026-12-01T00:00:00Z') })
    expect(out.period).toEqual({ fromInclusive: start, toExclusive: end, basis: 'settlement-instant', timeZone })
    expect(out.mes.period).toMatchObject({ fromInclusive: '2026-11-01', toExclusive: '2026-12-01', basis: 'appointment-civil', timeZone })
  })
  it('não presume fuso quando ausente nem transforma indisponibilidade em zeros', async () => {
    const salon = vi.fn().mockResolvedValue({ timeZone: null })
    const payments = vi.fn()
    const repo = new PrismaFinanceiroRepository({ salon: { findFirst: salon }, pagamento: { findMany: payments } } as unknown as PrismaClient)
    await expect(repo.resumo(ctx, { data: '2026-11-01' })).rejects.toThrow('Fuso do salão não configurado')
    expect(payments).not.toHaveBeenCalled()
    salon.mockRejectedValueOnce(new Error('indisponível'))
    await expect(repo.historico(ctx, {})).rejects.toThrow('indisponível')
  })
})
