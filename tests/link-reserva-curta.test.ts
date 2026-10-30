import {expect,it,vi} from 'vitest'
it('redireciona só link válido da mesma reserva e impede cache compartilhado',async()=>{
 vi.resetModules();vi.stubEnv('JWT_SECRET','test-only-secret-with-at-least-thirty-two-characters')
 const {novoCodigoCurto,hashCodigoCurto,bookingActor}=await import('@/shared/http/public-booking')
 const codigo=novoCodigoCurto()
 let row={salonId:'s',actorId:'public:1',expiraEm:new Date(Date.now()+60000),salon:{slug:'studio'},agendamento:{id:'a',salonId:'s',publicActorId:'public:1'}}
 const findUnique=vi.fn(async ({where}:{where:{codigoHash:string}})=>where.codigoHash===hashCodigoCurto(codigo)?row:null)
 vi.doMock('@/lib/db',()=>({db:{linkReservaCurta:{findUnique}}}))
 const {resolverLinkReservaCurta}=await import('@/modules/agenda/infrastructure/PrismaLinkReservaCurta')
 const destino=await resolverLinkReservaCurta(codigo),url=new URL(destino,'http://localhost')
 expect(url.pathname).toBe('/studio/reagendar/a')
 expect(await bookingActor(url.searchParams.get('token')!,'a')).toMatchObject({salonId:'s',actorId:'public:1'})
 row={...row,agendamento:{...row.agendamento,publicActorId:'public:2'}}
 await expect(resolverLinkReservaCurta(codigo)).rejects.toMatchObject({statusCode:404})
 row={...row,agendamento:{...row.agendamento,salonId:'outro'}}
 await expect(resolverLinkReservaCurta(codigo)).rejects.toMatchObject({statusCode:404})
 row={...row,expiraEm:new Date(0)}
 await expect(resolverLinkReservaCurta(codigo)).rejects.toMatchObject({statusCode:404})
 vi.doUnmock('@/lib/db');vi.unstubAllEnvs()
})
