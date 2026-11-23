import { describe, expect, it, vi } from 'vitest'
const { database, authorize } = vi.hoisted(() => ({
 database: {
  salon: { findFirst: vi.fn() }, ledger: { findMany: vi.fn() }, saldoProfissional: { findFirst: vi.fn() }, regraRepasse: { findFirst: vi.fn() },
 }, authorize: vi.fn(),
}))
vi.mock('@/shared/db/client', () => ({ db: database }))
vi.mock('@/modules/identidade', () => ({ identidade: { authorizeActiveSession: authorize } }))
import { ganhosProfissional } from '@/modules/financeiro/infrastructure/PrismaGanhosProfissional'

const ctx = { salonId: 's1', userId: 'u1', role: 'profissional' as const, profissionalId: 'p1' }
describe('consulta de ganhos', () => {
 it('consulta ledger apenas do salão e profissional da sessão com intervalo no fuso', async () => {
  database.salon.findFirst.mockResolvedValue({ timeZone: 'America/Sao_Paulo' })
  database.ledger.findMany.mockResolvedValue([])
  database.saldoProfissional.findFirst.mockResolvedValue(null)
  database.regraRepasse.findFirst.mockResolvedValue(null)
  const output = await ganhosProfissional(ctx, 'dia', '2026-10-28')
  expect(authorize).toHaveBeenCalledWith(ctx)
  expect(database.ledger.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ salonId: 's1', profissionalId: 'p1', agendamento: expect.objectContaining({ salonId: 's1', pagamentos: { some: { dataPagamento: { gte: new Date('2026-10-28T03:00:00Z'), lt: new Date('2026-10-29T03:00:00Z') } } } }) }) }))
  expect(output).toMatchObject({ total: 0, saldoAPagar: 0, proximoRepasse: null })
 })
 it('bloqueia gestora antes de qualquer leitura', async () => {
  database.ledger.findMany.mockClear()
  await expect(ganhosProfissional({ ...ctx, role: 'gestor', profissionalId: null }, 'dia', '2026-10-28')).rejects.toThrow()
  expect(database.ledger.findMany).not.toHaveBeenCalled()
 })
 it('propaga falha de leitura sem converter em ganhos zerados', async () => {
  database.salon.findFirst.mockResolvedValue({ timeZone: 'America/Sao_Paulo' })
  database.ledger.findMany.mockRejectedValueOnce(new Error('erro de leitura'))
  database.saldoProfissional.findFirst.mockResolvedValue(null)
  database.regraRepasse.findFirst.mockResolvedValue(null)
  await expect(ganhosProfissional(ctx, 'dia', '2026-10-28')).rejects.toThrow('erro de leitura')
 })
 it('devolve vencimento padrão da regra quinzenal sem erro', async () => {
  database.salon.findFirst.mockResolvedValue({ timeZone: 'America/Sao_Paulo' })
  database.ledger.findMany.mockResolvedValue([])
  database.saldoProfissional.findFirst.mockResolvedValue(null)
  database.regraRepasse.findFirst.mockResolvedValue({ frequencia: 'quinzenal' })
  expect((await ganhosProfissional(ctx, 'dia', '2026-10-28')).proximoRepasse).toMatchObject({quando:expect.any(String),regra:'quinzenal'})
 })

 it('inclui previsão dos atendimentos abertos do dia respeitando civil bounds, geraFinanceiro e percentualC da régua', async () => {
  database.salon.findFirst.mockResolvedValue({ timeZone: 'America/Sao_Paulo' })
  database.ledger.findMany.mockResolvedValue([])
  database.saldoProfissional.findFirst.mockResolvedValue(null)
  database.regraRepasse.findFirst.mockResolvedValue(null)
  ;(database as Record<string, unknown>).agendamento = {
   findMany: vi.fn().mockResolvedValueOnce([
    {
     servico: { precoBase: 200, reguas: [{ percentualC: 60, percentualA: 20 }], reguasCompartilhadas: [] },
     adicionais: [{ adicional: { preco: 40, modoComissao: 'herda', valorFixo: 0 } }],
    },
   ]),
  }
  const out = await ganhosProfissional(ctx, 'dia', '2026-10-28')
  expect((database as unknown as { agendamento: { findMany: ReturnType<typeof vi.fn> } }).agendamento.findMany).toHaveBeenCalledWith(
   expect.objectContaining({
    where: expect.objectContaining({
     salonId: 's1',
     profissionalId: 'p1',
     profissional: { salonId: 's1', geraFinanceiro: true },
     dataHora: { gte: new Date('2026-10-28T00:00:00Z'), lt: new Date('2026-10-29T00:00:00Z') },
    }),
   }),
  )
  expect(out).toMatchObject({ previstoRestanteHoje: 144, previsaoAteFimDoDia: 144, atendimentosTotaisDia: 1 })
 })

 it('calcula adicional com modoComissao fixo sem aplicar percentual do serviço', async () => {
  database.salon.findFirst.mockResolvedValue({ timeZone: 'America/Sao_Paulo' })
  database.ledger.findMany.mockResolvedValue([])
  database.saldoProfissional.findFirst.mockResolvedValue(null)
  database.regraRepasse.findFirst.mockResolvedValue(null)
  ;(database as Record<string, unknown>).agendamento = {
   findMany: vi.fn().mockResolvedValueOnce([
    {
     servico: { precoBase: 100, reguas: [{ percentualC: 50 }], reguasCompartilhadas: [] },
     adicionais: [{ adicional: { preco: 80, modoComissao: 'fixo', valorFixo: 20 } }],
    },
   ]),
  }
  const out = await ganhosProfissional(ctx, 'dia', '2026-10-28')
  expect(out).toMatchObject({ previstoRestanteHoje: 70, previsaoAteFimDoDia: 70, atendimentosTotaisDia: 1 })
 })

})
