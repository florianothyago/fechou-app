import { expect,it } from 'vitest'
import { origemSaldoFifo } from '@/modules/financeiro/application/queries/origem-saldo'
it('abate pagamentos dos créditos mais antigos e recompõe saldo em estorno de repasse',()=>{
 const r=origemSaldoFifo([
  {id:'c1',tipo:'credito',centavos:10000,agendamentoId:'a',em:'2026-10-01'},
  {id:'p1',tipo:'repasse',centavos:6000,em:'2026-10-02'},
  {id:'c2',tipo:'credito',centavos:5000,agendamentoId:'b',em:'2026-10-03'},
  {id:'e1',tipo:'estorno_repasse',centavos:2000,em:'2026-10-04'},
 ])
 expect(r).toEqual([{agendamentoId:'a',centavos:6000},{agendamentoId:'b',centavos:5000}])
})
it('remove crédito estornado antes de distribuir os repasses',()=>{
 expect(origemSaldoFifo([{id:'c1',tipo:'credito',centavos:10000,agendamentoId:'a',em:'2026-10-01'},{id:'c2',tipo:'credito',centavos:5000,agendamentoId:'b',em:'2026-10-02'},{id:'e',tipo:'estorno_credito',centavos:10000,estornoDeId:'c1',em:'2026-10-03'},{id:'p',tipo:'repasse',centavos:2000,em:'2026-10-04'}])).toEqual([{agendamentoId:'b',centavos:3000}])
})
it('repasses devolvem saldo, Pix, último repasse e aluguel líquido sem cruzar salão',async()=>{
 const {vi}=await import('vitest');vi.resetModules()
 const seen:unknown[]=[]
 const tx={usuario:{findUnique:async()=>({id:'u',salonId:'s',papel:'gestor',profissionalId:null,profissional:null})},salon:{findUnique:async()=>({timeZone:'UTC'})},profissional:{findMany:async({where}:{where:unknown})=>{seen.push(where);return [{id:'p',nome:'Ana',chavePix:'chave',tipoVinculo:'sublocada',aluguelMensal:100,regraRepasse:null,saldoProfissional:[{saldoAPagar:40}]}]}},ledger:{findMany:async()=>[{id:'c',salonId:'s',profissionalId:'p',tipoMovimento:'comissao_profissional',valor:-100,estornoDeId:null,estorno:null,estornoDe:null,createdAt:new Date(),agendamentoId:'a',agendamento:{dataHora:new Date(),profissionalId:'p',pagamentos:[{valorGorjeta:10}]}},{id:'q',salonId:'s',profissionalId:'p',tipoMovimento:'pagamento_profissional',valor:-60,estornoDeId:null,estorno:null,estornoDe:null,createdAt:new Date(),agendamentoId:null,agendamento:null}]},recebimentoAluguel:{findMany:async()=>[{profissionalId:'p',valorCentavos:10000}]}}
 vi.doMock('@/lib/db',()=>({db:{}}));vi.doMock('@/shared/serializable-retry/with-serializable-tx',()=>({withSerializableTx:async(_db:unknown,fn:(t:typeof tx)=>unknown)=>fn(tx)}))
 try{const {PrismaRepassesV3}=await import('@/modules/financeiro/infrastructure/PrismaRepassesV3');const rows=await new PrismaRepassesV3().listar({salonId:'s',userId:'u',role:'gestor',profissionalId:null});expect(rows[0]).toMatchObject({chavePix:'chave',saldoAPagar:40,ultimoRepasse:{valor:60},origemSaldo:'1 atendimento de hoje + gorjetas',aluguel:{valor:100,pagoNoMes:true}});expect(seen).toEqual([expect.objectContaining({salonId:'s'})])}finally{vi.doUnmock('@/lib/db');vi.doUnmock('@/shared/serializable-retry/with-serializable-tx');vi.resetModules()}
})
