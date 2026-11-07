import { afterAll, describe, expect, it } from 'vitest'
import { PrismaAgendaTx } from '@/modules/agenda/infrastructure/PrismaAgendaTx'
import { disponibilidadeV3 } from '@/modules/agenda/infrastructure/PrismaDisponibilidadeV3'
import { carregarVitrine } from '@/modules/catalogo/infrastructure/PrismaVitrineV3'
import { db } from '@/lib/db'
import { identidade } from '@/modules/identidade'
import { atualizarHabilitacoes } from '@/modules/catalogo'
import { cleanupSalon, financialFixture } from '../helpers/postgres-fixtures'

const salons: string[] = []
describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION !== '1')('COR-01 prontidão com PostgreSQL', () => {
 afterAll(async () => { for (const id of salons) await cleanupSalon(id); await db.$disconnect() })
 it('PR-01: exige um caminho habilitado e mantém pendência do serviço sem executora', async () => {
  const f = await financialFixture(); salons.push(f.salon.id)
  await db.horarioFuncionamento.create({data:{salonId:f.salon.id,diaSemana:1,abreMin:480,fechaMin:1080}})
  const before = await identidade.onboarding(f.ctx)
  expect(before.completo).toBe(false)
  expect(before.pendencias).toContainEqual(expect.objectContaining({entityId:f.servico.id}))
  await atualizarHabilitacoes(f.ctx,f.profissional.id,{servicoIds:[f.servico.id]})
  const after = await identidade.onboarding(f.ctx)
  expect(after.completo).toBe(true)
  expect(after.pendencias.some(p=>p.entityId===f.servico.id)).toBe(false)
  const outro=await db.servico.create({data:{salonId:f.salon.id,nome:'Outro',precoBase:50,duracaoMinutos:30}})
  const parcial=await identidade.onboarding(f.ctx)
  expect(parcial.completo).toBe(true)
  expect(parcial.pendencias).toContainEqual(expect.objectContaining({code:'SERVICE_PROFESSIONAL',entityId:outro.id}))
 })
 it('PR-03: comissão sem regra não oferece nem reserva; sublocada dispensa régua', async () => {
  const f=await financialFixture(); salons.push(f.salon.id)
  await db.horarioFuncionamento.createMany({data:Array.from({length:7},(_,diaSemana)=>({salonId:f.salon.id,diaSemana,abreMin:480,fechaMin:1080}))})
  await db.reguaComissao.deleteMany({where:{servicoId:f.servico.id}})
  await atualizarHabilitacoes(f.ctx,f.profissional.id,{servicoIds:[f.servico.id]})
  const now=new Date(), date=new Date(now.getTime()+86400000).toISOString().slice(0,10)
  const query={slug:f.salon.slug,servicoId:f.servico.id,adicionais:[],data:date}
  const tx=new PrismaAgendaTx(db,{salonId:f.salon.id,role:'public',actorId:'test'} as never)
  expect((await identidade.onboarding(f.ctx)).completo).toBe(false)
  expect(await tx.professionalCanDoService(f.profissional.id,f.servico.id)).toBe(false)
  expect((await disponibilidadeV3(query,now)).horarios).toEqual([])
  expect((await carregarVitrine(f.salon.slug,now)).servicos.find(s=>s.id===f.servico.id)?.profissionais).toEqual([])
  await db.profissional.update({where:{id:f.profissional.id},data:{tipoVinculo:'sublocada',geraFinanceiro:false}})
  expect((await identidade.onboarding(f.ctx)).completo).toBe(true)
  expect(await tx.professionalCanDoService(f.profissional.id,f.servico.id)).toBe(true)
  expect((await disponibilidadeV3(query,now)).horarios?.length).toBeGreaterThan(0)
  expect((await carregarVitrine(f.salon.slug,now)).servicos.find(s=>s.id===f.servico.id)?.profissionais).toHaveLength(1)
  await db.profissional.update({where:{id:f.profissional.id},data:{geraFinanceiro:true}})
  expect((await identidade.onboarding(f.ctx)).completo).toBe(true)
  expect(await tx.professionalCanDoService(f.profissional.id,f.servico.id)).toBe(true)
  expect((await disponibilidadeV3(query,now)).horarios?.length).toBeGreaterThan(0)
  expect((await carregarVitrine(f.salon.slug,now)).servicos.find(s=>s.id===f.servico.id)?.profissionais).toHaveLength(1)
 })

 it('PR-02/04: rejeita serviço de outro salão ou inativo e repetição mantém um vínculo', async () => {
  const f=await financialFixture(), other=await financialFixture(); salons.push(f.salon.id,other.salon.id)
  await expect(atualizarHabilitacoes(f.ctx,f.profissional.id,{servicoIds:[other.servico.id]})).rejects.toThrow()
  await db.servico.update({where:{id:f.servico.id},data:{ativo:false}})
  await expect(atualizarHabilitacoes(f.ctx,f.profissional.id,{servicoIds:[f.servico.id]})).rejects.toThrow()
  await db.servico.update({where:{id:f.servico.id},data:{ativo:true}})
  await atualizarHabilitacoes(f.ctx,f.profissional.id,{servicoIds:[f.servico.id]})
  await atualizarHabilitacoes(f.ctx,f.profissional.id,{servicoIds:[f.servico.id]})
  expect(await db.profissionalServico.count({where:{salonId:f.salon.id,profissionalId:f.profissional.id,servicoId:f.servico.id}})).toBe(1)
  await db.profissional.update({where:{id:f.profissional.id},data:{ativo:false}})
  expect((await identidade.onboarding(f.ctx)).pendencias).toContainEqual(expect.objectContaining({entityId:f.servico.id}))
 })
 it('PR-06: agenda lotada não desfaz prontidão nem cria horário', async () => {
  const f=await financialFixture(); salons.push(f.salon.id)
  const now=new Date(), date=new Date(now.getTime()+86400000).toISOString().slice(0,10), weekday=new Date(`${date}T00:00:00Z`).getUTCDay()
  await db.horarioFuncionamento.create({data:{salonId:f.salon.id,diaSemana:weekday,abreMin:600,fechaMin:660}})
  await atualizarHabilitacoes(f.ctx,f.profissional.id,{servicoIds:[f.servico.id]})
  await db.agendamento.update({where:{id:f.agendamento.id},data:{dataHora:new Date(`${date}T10:00:00Z`)}})
  expect((await identidade.onboarding(f.ctx)).completo).toBe(true)
  expect((await disponibilidadeV3({slug:f.salon.slug,servicoId:f.servico.id,adicionais:[],data:date},now)).horarios).toEqual([])
 })

 it('COR-01 régua direta estrangeira não habilita; legado nulo legítimo habilita', async () => {
  const f=await financialFixture(), other=await financialFixture();salons.push(f.salon.id,other.salon.id)
  await db.horarioFuncionamento.createMany({data:Array.from({length:7},(_,diaSemana)=>({salonId:f.salon.id,diaSemana,abreMin:480,fechaMin:1080}))})
  await atualizarHabilitacoes(f.ctx,f.profissional.id,{servicoIds:[f.servico.id]})
  await db.reguaComissao.updateMany({where:{servicoId:f.servico.id},data:{salonId:other.salon.id}})
  const now=new Date(),date=new Date(now.getTime()+86400000).toISOString().slice(0,10)
  const query={slug:f.salon.slug,servicoId:f.servico.id,adicionais:[],data:date}
  const tx=new PrismaAgendaTx(db,{salonId:f.salon.id,role:'public',actorId:'test'} as never)
  expect((await identidade.onboarding(f.ctx)).completo).toBe(false)
  expect(await tx.professionalCanDoService(f.profissional.id,f.servico.id)).toBe(false)
  expect((await disponibilidadeV3(query,now)).horarios).toEqual([])
  expect((await carregarVitrine(f.salon.slug,now)).servicos.find(s=>s.id===f.servico.id)?.profissionais).toEqual([])
  await db.reguaComissao.updateMany({where:{servicoId:f.servico.id},data:{salonId:null}})
  expect((await identidade.onboarding(f.ctx)).completo).toBe(true)
  expect(await tx.professionalCanDoService(f.profissional.id,f.servico.id)).toBe(true)
  expect((await disponibilidadeV3(query,now)).horarios?.length).toBeGreaterThan(0)
  expect((await carregarVitrine(f.salon.slug,now)).servicos.find(s=>s.id===f.servico.id)?.profissionais).toHaveLength(1)
 })

})
