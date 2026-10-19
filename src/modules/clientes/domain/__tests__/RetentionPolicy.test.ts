import {describe,expect,it} from 'vitest'
import {retention,type RetentionInput} from '../RetentionPolicy'
const now=new Date('2026-10-20T12:00:00Z'),days=(d:number)=>new Date(now.getTime()-d*86400000)
const base:RetentionInput={ativo:true,optOutComunicacao:false,telefone:'11988887777',datasVisitasFinalizadasUTC:[days(70)],temAgendamentoFuturoAtivo:false,dataUltimoDisparoPromoOuReativacaoUTC:null,hojeUTC:now}
describe('WP-005 RetentionPolicy',()=>{
 it('EC-WP5-01: three 30-day visits and 35 days absence uses personal cycle',()=>{expect(retention({...base,datasVisitasFinalizadasUTC:[days(95),days(65),days(35)]})).toMatchObject({cicloEsperadoDias:30,elegivel:true})})
 it('EC-WP5-02: one visit uses 60-day fallback; 45 days is early, 60 is eligible',()=>{expect(retention({...base,datasVisitasFinalizadasUTC:[days(45)]}).elegivel).toBe(false);expect(retention({...base,datasVisitasFinalizadasUTC:[days(60)]}).elegivel).toBe(true)})
 it.each([[70,70,7],[72,70,7],[435,70,180]])('EC-WP5-03: intervals %s to %s clamp to %s days',(first,last,cycle)=>{expect(retention({...base,datasVisitasFinalizadasUTC:[days(first),days(last)]}).cicloEsperadoDias).toBe(cycle)})
 it('EC-WP5-04: future active appointment blocks return campaign',()=>{expect(retention({...base,temAgendamentoFuturoAtivo:true})).toMatchObject({elegivel:false,motivoBloqueio:'AGENDAMENTO_FUTURO_ATIVO'})})
 it('EC-WP5-05: 10-day cooldown, opt-out and inactive are independently blocked',()=>{
  expect(retention({...base,dataUltimoDisparoPromoOuReativacaoUTC:days(10)}).motivoBloqueio).toBe('COOLDOWN_RECENTE')
  expect(retention({...base,optOutComunicacao:true}).motivoBloqueio).toBe('OPT_OUT')
  expect(retention({...base,ativo:false}).motivoBloqueio).toBe('INATIVA')
 })
})
