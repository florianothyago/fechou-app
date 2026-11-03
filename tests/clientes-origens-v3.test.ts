import { expect, it } from 'vitest'
import { agregarOrigens } from '@/modules/clientes/application/origens-v3'
it('agrupa a primeira reserva no mês civil e preserva origem desconhecida',()=>{
 const reserva=(createdAt:string,origem:string|null=null,publicActorId:string|null=null)=>({createdAt:new Date(createdAt),origem,publicActorId})
 const out=agregarOrigens([
  {origem:'indicacao',agendamentos:[reserva('2026-11-01T03:00:00Z')]},
  {origem:null,agendamentos:[reserva('2026-11-02T12:00:00Z',null,'public')]},
  {origem:null,agendamentos:[reserva('2026-11-03T12:00:00Z')]},
  {origem:'google',agendamentos:[reserva('2026-11-01T02:59:00Z')]},
  {origem:'balcao',agendamentos:[]},
 ],'2026-11','America/Sao_Paulo')
 expect(out).toEqual({mes:'2026-11',base:'primeira_reserva_registrada',origens:[{origem:'indicacao',quantidade:1},{origem:'link_reserva',quantidade:1},{origem:'nao_informada',quantidade:1}],total:3})
})

it('protege a agregação por papel e mantém a consulta no salão autenticado',async()=>{
 const { vi }=await import('vitest')
 const findMany=vi.fn().mockResolvedValue([])
 vi.doMock('@/lib/db',()=>({db:{cliente:{findMany},salon:{findUnique:vi.fn().mockResolvedValue({timeZone:'America/Sao_Paulo'})}}}))
 vi.doMock('@/modules/identidade',()=>({identidade:{authorizeActiveSession:vi.fn().mockResolvedValue(undefined)},assertActiveIdentity:vi.fn()}))
 const {PrismaFichaV3}=await import('@/modules/clientes/infrastructure/PrismaFichaV3')
 const repo=new PrismaFichaV3()
 const ctx={salonId:'s',userId:'u',role:'gestor' as const,profissionalId:null}
 await repo.origens(ctx,new Date('2026-11-03T12:00:00Z'))
 expect(findMany).toHaveBeenCalledWith(expect.objectContaining({where:expect.objectContaining({salonId:'s'})}))
 await expect(repo.origens({...ctx,role:'profissional',profissionalId:'p'})).rejects.toThrow()
 await expect(repo.origens({...ctx,role:'recepcionista'})).rejects.toThrow()
 expect(findMany).toHaveBeenCalledTimes(1)
 vi.doUnmock('@/lib/db');vi.doUnmock('@/modules/identidade')
})
