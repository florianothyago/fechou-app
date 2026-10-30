import { expect,it } from 'vitest'
import { projetarClienteLinha,validarCuidado } from '@/modules/clientes/application/ficha-v3'
const row={id:'c',nome:'Ana',telefone:'11999999999',aniversarioDia:null,aniversarioMes:null,visitas:[new Date('2026-08-01T10:00Z'),new Date('2026-09-01T10:00Z')],faltasRecentes:2,totalGasto:300}
it('recepcionista e profissional não recebem chave totalGasto; gestora recebe',()=>{
 const now=new Date('2026-09-28T00:00Z')
 expect(projetarClienteLinha(row,'gestor',now,60)).toMatchObject({totalGasto:300,ritmo:'perto',cicloDias:31,visitas:2})
 for(const papel of ['recepcionista','profissional']) expect(projetarClienteLinha(row,papel,now,60)).not.toHaveProperty('totalGasto')
})
it('cuidado exige consentimento e texto não vazio',()=>{
 expect(()=>validarCuidado({tipo:'alergia',texto:'Látex'})).toThrowError(expect.objectContaining({code:'CONSENTIMENTO_OBRIGATORIO'}))
 expect(validarCuidado({tipo:'alergia',texto:'Látex',consentimento:{origem:'balcao'}})).toMatchObject({tipo:'alergia',texto:'Látex',consentimentoOrigem:'balcao'})
})
it('leitura da recepcionista não consulta pagamentos e profissional só consulta cliente que atendeu',async()=>{
 const {vi}=await import('vitest')
 const findMany=vi.fn(async()=>[])
 vi.resetModules();vi.doMock('@/lib/db',()=>({db:{salon:{findUnique:async()=>({timeZone:'America/Sao_Paulo',cicloRetornoPadraoDias:60})},cliente:{findMany}}}));vi.doMock('@/modules/identidade',()=>({identidade:{authorizeActiveSession:async()=>{}}}))
 try {
  const {PrismaFichaV3}=await import('@/modules/clientes/infrastructure/PrismaFichaV3')
  const repo=new PrismaFichaV3()
  const ctx={salonId:'s',userId:'u',role:'recepcionista' as const,profissionalId:null}
  expect(await repo.listar(ctx,new URLSearchParams())).toEqual({itens:[],nextCursor:null})
  expect(findMany).toHaveBeenLastCalledWith(expect.objectContaining({where:{salonId:'s',ativo:true,nome:{not:'Bloqueio de Horario'}},include:{agendamentos:expect.objectContaining({where:{salonId:'s'},select:expect.objectContaining({pagamentos:false})})}}))
  await expect(repo.ficha({...ctx,role:'profissional',profissionalId:'p'},'alheia')).rejects.toMatchObject({statusCode:404})
  expect(findMany).toHaveBeenLastCalledWith(expect.objectContaining({where:{salonId:'s',ativo:true,nome:{not:'Bloqueio de Horario'},id:'alheia',agendamentos:{some:{salonId:'s',profissionalId:'p',status:'finalizado'}}}}))
 } finally{vi.doUnmock('@/lib/db');vi.doUnmock('@/modules/identidade');vi.resetModules()}
})
