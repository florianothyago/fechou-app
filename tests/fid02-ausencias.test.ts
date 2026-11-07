import { expect, it, vi, afterEach } from 'vitest'
import { validarSlotV3 } from '@/modules/agenda/application/queries/regras-publicas-v3'
afterEach(()=>{vi.doUnmock('@/lib/db');vi.doUnmock('@/shared/serializable-retry/with-serializable-tx');vi.resetModules()})
it('reserva recusa profissional ausente, mesmo em horário livre',()=>{
 expect(()=>validarSlotV3('2026-11-02T10:00',30,{ausente:true,timeZone:'America/Sao_Paulo',janelaReservaDias:60,antecedenciaReservaMin:120,limiteCancelamentoLinkMin:1440,funcionamento:{abreMin:480,fechaMin:1080},feriado:null,escala:[]},new Date('2026-10-30T12:00Z'),true)).toThrow()
})
it('disponibilidade não oferece profissional ausente no intervalo inclusivo',async()=>{
 const db={salon:{findUnique:async()=>({id:'s',timeZone:'America/Sao_Paulo',janelaReservaDias:60,antecedenciaReservaMin:120,listaEsperaAtiva:true,horaAbertura:480,horaFechamento:1080})},servico:{findFirst:async()=>({id:'serv',duracaoMinutos:30,upsells:[]})},reguaComissao:{findFirst:async()=>({id:'r1'})},profissional:{findMany:async()=>[{id:'p',escalas:[],ausencias:[{inicio:'2026-11-01',fim:'2026-11-03'}]}]},horarioFuncionamento:{findMany:async()=>[]},feriado:{findMany:async()=>[]},listaEspera:{findMany:async()=>[]},agendamento:{findMany:async()=>[]}}
 vi.doMock('@/lib/db',()=>({db}))
 const {disponibilidadeV3}=await import('@/modules/agenda/infrastructure/PrismaDisponibilidadeV3')
 const result=await disponibilidadeV3({slug:'s',servicoId:'serv',adicionais:[],data:'2026-11-03'},new Date('2026-10-30T12:00Z'))
 expect(result.horarios).toEqual([])
})
it('registrar aviso é idempotente e recusa agendamento alheio',async()=>{
 const item={id:'aus',salonId:'s',profissionalId:'p',tipo:'folga',inicio:'2026-11-01',fim:'2026-11-01',avisados:[] as string[],profissional:{id:'p',nome:'Ana'}}
 const tx={usuario:{findUnique:async()=>({papel:'gestor',profissionalId:null})},ausenciaProfissional:{findFirst:async()=>item,update:async({data}:{data:{avisados:string[]}})=>{item.avisados=data.avisados}},agendamento:{findMany:async()=>[{id:'a',dataHora:new Date('2026-11-01T10:00Z'),cliente:{id:'c',nome:'Cliente',telefone:'11999999999'}}]}}
 vi.doMock('@/lib/db',()=>({db:{}}));vi.doMock('@/shared/serializable-retry/with-serializable-tx',()=>({withSerializableTx:async(_:unknown,fn:(tx:unknown)=>unknown)=>fn(tx)}))
 const {PrismaAusencias}=await import('@/modules/identidade/infrastructure/PrismaAusencias')
 const repo=new PrismaAusencias(),ctx={salonId:'s',userId:'u',role:'gestor' as const,profissionalId:null}
 expect(await repo.avisar(ctx,'aus','a')).toMatchObject({avisadas:1})
 expect(await repo.avisar(ctx,'aus','a')).toMatchObject({avisadas:1})
 await expect(repo.avisar(ctx,'aus','alheio')).rejects.toMatchObject({statusCode:404})
})
