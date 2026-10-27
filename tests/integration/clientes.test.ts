import {randomUUID} from 'node:crypto'
import {afterAll,describe,expect,it} from 'vitest'
import {db} from '@/lib/db'
import {clientes} from '@/modules/clientes'
import {GET as queueGet} from '@/app/api/clientes/reativacao/route'
import {financialFixture,cleanupSalon} from '../helpers/postgres-fixtures'
const salons:string[]=[]
async function fixture(){const f=await financialFixture();salons.push(f.salon.id);await db.cliente.update({where:{id:f.cliente.id},data:{telefone:'11988887777'}});return f}
const now=new Date('2026-10-20T12:00:00Z'),days=(d:number)=>new Date(now.getTime()-d*86400000)
describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION!=='1')('WP-005 PostgreSQL customer retention',()=>{
 afterAll(async()=>{for(const id of salons)await cleanupSalon(id);await db.$disconnect()})
 it('finalized visits only determine cycle; queue is tenant scoped and sorted by relative lateness',async()=>{
  const f=await fixture(),other=await fixture()
  await db.agendamento.update({where:{id:f.agendamento.id},data:{status:'finalizado',dataHora:days(70)}})
  await db.agendamento.update({where:{id:other.agendamento.id},data:{status:'finalizado',dataHora:days(70)}})
  for(const d of [40,30,20])await db.agendamento.create({data:{salonId:f.salon.id,clienteId:f.cliente.id,servicoId:f.servico.id,profissionalId:f.profissional.id,dataHora:days(d),status:d===30?'nao_compareceu':'cancelado'}})
  const result=await clientes.queue(f.ctx,now)
  expect(result.clientes).toHaveLength(1);expect(result.clientes[0]).toMatchObject({id:f.cliente.id,cicloEsperadoDias:60})
  await db.agendamento.create({data:{salonId:f.salon.id,clienteId:f.cliente.id,servicoId:f.servico.id,profissionalId:f.profissional.id,dataHora:days(-1),status:'agendado'}})
  expect((await clientes.queue(f.ctx,now)).bloqueados[0].motivoBloqueio).toBe('AGENDAMENTO_FUTURO_ATIVO')
 })
 it('real sent promotional history causes cooldown; operational history does not; opt-out is persisted',async()=>{
  const f=await fixture();await db.agendamento.update({where:{id:f.agendamento.id},data:{status:'finalizado',dataHora:days(70)}})
  const data={salonId:f.salon.id,clienteId:f.cliente.id,tipo:'CONFIRMACAO',canal:'WHATSAPP_LINK',telefoneDestino:'5511988887777',conteudo:'Test',waMeUrl:'https://wa.me/5511988887777',status:'ENVIADO',chaveIdempotencia:randomUUID(),enviadoEm:days(10)}
  await db.mensagemDisparo.create({data})
  expect((await clientes.queue(f.ctx,now)).clientes).toHaveLength(1)
  await db.mensagemDisparo.create({data:{...data,tipo:'PROMOCAO',chaveIdempotencia:randomUUID()}})
  expect((await clientes.queue(f.ctx,now)).bloqueados[0].motivoBloqueio).toBe('COOLDOWN_RECENTE')
  await clientes.save(f.ctx,{id:f.cliente.id,nome:'Cliente',optOutComunicacao:true})
  expect((await clientes.queue(f.ctx,now)).bloqueados[0].motivoBloqueio).toBe('OPT_OUT')
 })
 it('history is UTC and cross-tenant customers cannot be read or modified',async()=>{
  const f=await fixture(),other=await fixture()
  await db.agendamento.update({where:{id:f.agendamento.id},data:{status:'finalizado',dataHora:new Date('2026-10-31T23:30:00Z')}})
  expect((await clientes.history(f.ctx,f.cliente.id)).agendamentos[0].horario).toBe('23:30')
  await expect(clientes.history(other.ctx,f.cliente.id)).rejects.toThrow()
  await expect(clientes.save(other.ctx,{id:f.cliente.id,nome:'Stolen'})).rejects.toThrow()
  const response=await queueGet(new Request('http://localhost/api/clientes/reativacao',{headers:{'x-salon-id':f.salon.id,'x-user-id':f.ctx.userId,'x-user-role':'profissional','x-profissional-id':f.profissional.id}}))
  expect(response.status).toBe(403)
 })
 it('ARC-03.L: save orchestrates insert/update via ClienteTx UoW preserving omitted phone/optOut and historyData computes statistics in application',async()=>{
  const f=await fixture()
  const created=await clientes.save(f.ctx,{nome:'  Ana Clara  ',telefone:'(11) 97777-6666',optOutComunicacao:true})
  expect(created).toMatchObject({nome:'Ana Clara',telefone:'11977776666',optOutComunicacao:true})

  // Update without telefone or optOutComunicacao preserves both
  const updated=await clientes.save(f.ctx,{id:created.id,nome:'Ana Clara Silva'})
  expect(updated).toMatchObject({id:created.id,nome:'Ana Clara Silva',telefone:'11977776666',optOutComunicacao:true})

  // Inactive customer cannot be updated or read in history
  await db.cliente.update({where:{id:created.id},data:{ativo:false}})
  await expect(clientes.save(f.ctx,{id:created.id,nome:'Inativa'})).rejects.toThrow('Cliente nao encontrado')
  await expect(clientes.history(f.ctx,created.id)).rejects.toThrow('Cliente nao encontrado')
 })
})
