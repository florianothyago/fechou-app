import {expect,it,vi} from 'vitest'
it('mês inclui despesas legadas e valores líquidos sem consultar outro salão',async()=>{
 vi.resetModules()
 const monthPayment={valorServicos:100,valorGorjeta:10,valorTotal:110,agendamento:{id:'a',dataHora:new Date('2026-10-15T10:00Z'),profissional:{id:'p',nome:'Ana'}}}
 const tx={usuario:{findUnique:async()=>({id:'u',salonId:'s',papel:'gestor',profissionalId:null,profissional:null})},salon:{findUnique:async()=>({timeZone:'UTC'})},pagamento:{findMany:vi.fn().mockResolvedValueOnce([monthPayment]).mockResolvedValueOnce([{valorServicos:80,valorTotal:80,agendamentoId:'b'}])},ledger:{findMany:vi.fn().mockResolvedValueOnce([{valor:-30,tipoMovimento:'comissao_profissional',agendamentoId:'a',profissionalId:'p',estornoDe:null}]).mockResolvedValueOnce([]).mockResolvedValueOnce([{valor:-5}]).mockResolvedValueOnce([])},despesa:{findMany:async()=>[]},profissional:{findMany:async()=>[]},saldoProfissional:{findMany:async()=>[{saldoAPagar:30}]}}
 vi.doMock('@/lib/db',()=>({db:{}}));vi.doMock('@/shared/serializable-retry/with-serializable-tx',()=>({withSerializableTx:async(_db:unknown,fn:(t:typeof tx)=>unknown)=>fn(tx)}))
 try{const {consultarMes}=await import('@/modules/financeiro/infrastructure/PrismaMesV3');const r=await consultarMes({salonId:'s',userId:'u',role:'gestor',profissionalId:null},'2026-10');expect(r).toMatchObject({faturamento:100,comissoes:20,despesas:{variavel:5},resultado:75,variacaoPct:25,ficouComSalao:80,porProfissional:[{profissional:{id:'p',nome:'Ana'},parteDela:20}]});expect(tx.ledger.findMany.mock.calls.every(c=>JSON.stringify(c[0]).includes('"salonId":"s"'))).toBe(true)}finally{vi.doUnmock('@/lib/db');vi.doUnmock('@/shared/serializable-retry/with-serializable-tx');vi.resetModules()}
})

it('inclui sublocadas em porProfissional com ficouComSalao igual ao aluguel sem somar no faturamento do salão',async()=>{
 vi.resetModules()
 const monthPayment={valorServicos:100,valorGorjeta:0,valorTotal:100,agendamento:{id:'a',dataHora:new Date('2026-10-15T10:00Z'),profissional:{id:'p',nome:'Ana'}}}
 const subPayment={valorServicos:2000,agendamento:{profissional:{id:'sub1',nome:'Lia Sub'}}}
 const tx={
  usuario:{findUnique:async()=>({id:'u',salonId:'s',papel:'gestor',profissionalId:null,profissional:null})},
  salon:{findUnique:async()=>({timeZone:'UTC'})},
  pagamento:{findMany:vi.fn().mockResolvedValueOnce([monthPayment]).mockResolvedValueOnce([]).mockResolvedValueOnce([subPayment])},
  ledger:{findMany:vi.fn().mockResolvedValueOnce([{valor:-20,tipoMovimento:'comissao_profissional',agendamentoId:'a',profissionalId:'p',estornoDe:null}]).mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([])},
  despesa:{findMany:async()=>[{tipo:'fixa',valorCentavos:50000}]},
  profissional:{findMany:async()=>[{id:'sub1',nome:'Lia Sub',aluguelMensal:1300}]},
  saldoProfissional:{findMany:async()=>[]},
 }
 vi.doMock('@/lib/db',()=>({db:{}}))
 vi.doMock('@/shared/serializable-retry/with-serializable-tx',()=>({withSerializableTx:async(_db:unknown,fn:(t:typeof tx)=>unknown)=>fn(tx)}))
 try{
  const {consultarMes}=await import('@/modules/financeiro/infrastructure/PrismaMesV3')
  const r=await consultarMes({salonId:'s',userId:'u',role:'gestor',profissionalId:null},'2026-10')
  expect(r.faturamento).toBe(100)
  expect(r.aluguelSublocadas).toBe(1300)
  expect(r.porProfissional).toHaveLength(2)
  expect(r.porProfissional[0]).toMatchObject({tipoVinculo:'comissionada',faturou:100,parteDela:20,ficouComSalao:80})
  expect(r.porProfissional[1]).toMatchObject({profissional:{id:'sub1',nome:'Lia Sub'},tipoVinculo:'sublocada',atendimentos:1,faturou:2000,parteDela:2000,ficouComSalao:1300})
  expect(r.faltaParaCobrirDespesas).toBe(0)
 }finally{vi.doUnmock('@/lib/db');vi.doUnmock('@/shared/serializable-retry/with-serializable-tx');vi.resetModules()}
})
