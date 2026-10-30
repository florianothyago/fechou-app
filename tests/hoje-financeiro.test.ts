import { expect, it } from 'vitest'
it('dinheiro usa o dia civil do salão para pagamentos e preços em reais para previsão', async () => {
 const { vi } = await import('vitest')
 const pagamentos = vi.fn().mockResolvedValue([{valorTotal:120.5},{valorTotal:9.5}])
 const agendamentos = vi.fn().mockResolvedValue([{servico:{precoBase:80},adicionais:[{adicional:{preco:15}}]}])
 vi.doMock('@/lib/db', () => ({db:{pagamento:{findMany:pagamentos},agendamento:{findMany:agendamentos}}}))
 const { carregarDinheiroHoje } = await import('@/modules/financeiro/infrastructure/PrismaRotinaFinanceira')
 expect(await carregarDinheiroHoje('s','2026-10-29','America/Sao_Paulo')).toEqual({recebido:130,previsto:95,previstoDia:95})
 expect(pagamentos.mock.calls[0][0].where).toMatchObject({dataPagamento:{gte:new Date('2026-10-29T03:00:00Z'),lt:new Date('2026-10-30T03:00:00Z')},agendamento:{salonId:'s'}})
 expect(agendamentos.mock.calls[0][0].where).toMatchObject({salonId:'s',dataHora:{gte:new Date('2026-10-29T00:00:00Z'),lt:new Date('2026-10-30T00:00:00Z')}})
 vi.doUnmock('@/lib/db')
})
