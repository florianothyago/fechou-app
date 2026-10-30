import {expect,it,vi} from 'vitest'
it('resumo do robô aceita telefone formatado e oculta reserva de outra cliente',async()=>{
 vi.resetModules()
 let telefone='(11) 99999-9999'
 const a={id:'a',salonId:'s',status:'agendado',dataHora:new Date('2026-11-01T10:00Z'),duracaoMinutos:30,profissional:{id:'p',salonId:'s',nome:'Ana'},cliente:{salonId:'s',telefone},servico:{id:'x',salonId:'s',nome:'Corte',duracaoMinutos:30},adicionais:[]}
 vi.doMock('@/lib/db',()=>({db:{}}));vi.doMock('@/shared/serializable-retry/with-serializable-tx',()=>({withSerializableTx:async(_db:unknown,fn:(tx:unknown)=>unknown)=>fn({})}));vi.doMock('@/modules/agenda/infrastructure/PrismaAgendaTx',()=>({PrismaAgendaTx:class{async botAuthorized(){return true}async loadBooking(){return {...a,cliente:{...a.cliente,telefone}}}}}))
 try{const {resumoBot}=await import('@/modules/agenda/infrastructure/PrismaBotResumo');const actor={salonId:'s',actorId:'bot:x',role:'bot' as const,telefoneConversa:'5511999999999',botKeyHash:'hash'};expect(await resumoBot(actor,'a')).toMatchObject({id:'a',profissional:{id:'p'},servico:{id:'x'}});telefone='11888888888';await expect(resumoBot(actor,'a')).rejects.toMatchObject({statusCode:404})}finally{for(const m of ['@/lib/db','@/shared/serializable-retry/with-serializable-tx','@/modules/agenda/infrastructure/PrismaAgendaTx'])vi.doUnmock(m);vi.resetModules()}
})
