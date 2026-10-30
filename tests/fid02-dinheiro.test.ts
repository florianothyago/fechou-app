import { expect, it, vi } from 'vitest'
it('previstoDia inclui fechados e abertos, preservando previsto apenas dos abertos',async()=>{
 vi.doMock('@/lib/db',()=>({db:{pagamento:{findMany:async()=>[{valorTotal:40}]},agendamento:{findMany:async()=>[{status:'finalizado',servico:{precoBase:50},adicionais:[]},{status:'agendado',servico:{precoBase:100},adicionais:[{adicional:{preco:20}}]}]}}}))
 const {carregarDinheiroHoje}=await import('@/modules/financeiro/infrastructure/PrismaRotinaFinanceira')
 expect(await carregarDinheiroHoje('s','2026-10-30','America/Sao_Paulo')).toEqual({recebido:40,previsto:120,previstoDia:170})
 vi.doUnmock('@/lib/db')
})
