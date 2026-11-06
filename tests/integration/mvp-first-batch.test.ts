import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import { identidade } from '@/modules/identidade'
import { financeiro } from '@/modules/financeiro'
import { cleanupSalon, financialFixture } from '../helpers/postgres-fixtures'

const salons: string[] = []
async function fixture() { const f = await financialFixture(); salons.push(f.salon.id); return f }
describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION !== '1')('MVP first batch PostgreSQL contracts', () => {
  afterAll(async () => { for (const id of salons) await cleanupSalon(id); await db.$disconnect() })
  it('CID-A resolves persisted scope, rejects tenant/role mismatch and inactive professionals', async () => {
    const f = await fixture(), other = await fixture()
    const user = await db.usuario.create({ data: {
      salonId: f.salon.id, profissionalId: f.profissional.id, nome: 'Pro', papel: 'profissional',
      email: `scope-${randomUUID()}@example.test`, senha: 'test-hash-not-a-login',
    } })
    const ctx = { salonId: f.salon.id, userId: user.id, role: 'profissional' as const, profissionalId: f.profissional.id }
    const result = await identidade.me(ctx)
    expect(result).toMatchObject({ id: user.id, salonId: f.salon.id, papel: 'profissional', profissionalId: f.profissional.id })
    expect(result).not.toHaveProperty('senha')
    await expect(identidade.me({ ...ctx, salonId: other.salon.id })).rejects.toThrow()
    await expect(identidade.me({ ...ctx, role: 'gestor', profissionalId: null })).rejects.toThrow()
    await db.profissional.update({ where: { id: f.profissional.id }, data: { ativo: false } })
    await expect(identidade.me(ctx)).rejects.toThrow()
  })
  it('FIN-A reconciles BRL series with persisted closure and excludes the exclusive endpoint and foreign salon', async () => {
    const f = await fixture(), other = await fixture()
    // The reporting period follows the salon's civil day, including after 21h
    // in São Paulo when the UTC calendar is already on the following day.
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: f.salon.timeZone ?? 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date())
    const start = new Date(`${today}T00:00:00Z`); start.setUTCDate(start.getUTCDate() - 6)
    const end = new Date(`${today}T00:00:00Z`); end.setUTCDate(end.getUTCDate() + 1)
    await db.agendamento.update({ where: { id: f.agendamento.id }, data: { dataHora: start } })
    await financeiro.fechar(f.ctx, { agendamentoId: f.agendamento.id, formaPagamento: 'pix' }, randomUUID())
    const endpoint = await db.agendamento.create({ data: { salonId: f.salon.id, profissionalId: f.profissional.id, clienteId: f.cliente.id, servicoId: f.servico.id, dataHora: end } })
    await financeiro.fechar(f.ctx, { agendamentoId: endpoint.id, formaPagamento: 'pix' }, randomUUID())
    await db.agendamento.update({ where: { id: other.agendamento.id }, data: { dataHora: start } })
    await financeiro.fechar(other.ctx, { agendamentoId: other.agendamento.id, formaPagamento: 'pix' }, randomUUID())
    const history = await financeiro.historico(f.ctx, new URLSearchParams({ periodo: 'semana' }))
    expect(history.unit).toBe('BRL')
    expect(history.period).toMatchObject({ fromInclusive: start.toISOString().slice(0, 10), toExclusive: end.toISOString().slice(0, 10), basis: 'appointment-civil', timeZone: 'America/Sao_Paulo' })
    expect(history.series).toHaveLength(7)
    expect(history.quantidade).toBe(1)
    expect(history.total).toBe(200)
    expect(history.series[0].total).toBe(200)
    expect(history.series.slice(1).every(point => point.total === 0)).toBe(true)
    expect(history.series.reduce((sum, point) => sum + point.total, 0)).toBe(history.total)
  })
})
