import { expect, it } from 'vitest'
import { validarOfertaEspera, bloqueiosEspera } from '@/modules/agenda/application/queries/oferta-espera'
const now=new Date('2026-10-30T10:00:00Z')
const oferta={id:'e',salonId:'s',clienteId:'c',servicoId:'serv',profissionalOfertaId:'p',inicioOferta:'2026-11-02T10:00',duracaoOfertaMin:60,reservadoAte:new Date('2026-10-30T10:30:00Z'),ofertaToken:'secreto',status:'avisada'}
it('esconde a vaga e intervalos sobrepostos até expirar; token certo vê só a própria oferta',()=>{
 expect(bloqueiosEspera([oferta],now,'serv')).toHaveLength(1)
 expect(bloqueiosEspera([oferta],now,'serv','secreto')).toEqual([])
 expect(bloqueiosEspera([oferta],now,'outro','secreto')).toHaveLength(1)
 expect(bloqueiosEspera([oferta],new Date('2026-10-30T10:30:00Z'),'serv')).toEqual([])
})
it('só token válido no horário, serviço e profissional oferecidos pode reservar',()=>{
 const request={profissionalId:'p',inicio:'2026-11-02T10:00',duracaoMin:60,servicoId:'serv',ofertaToken:'secreto'}
 expect(()=>validarOfertaEspera([oferta],request,now)).not.toThrow()
 for(const change of [{ofertaToken:undefined},{ofertaToken:'errado'},{inicio:'2026-11-02T10:30'},{duracaoMin:90},{servicoId:'outro'},{profissionalId:'outra'}]) expect(()=>validarOfertaEspera([oferta],{...request,...change},now)).toThrowError(expect.objectContaining({statusCode:409}))
 expect(()=>validarOfertaEspera([oferta],request,new Date('2026-10-30T10:30:00Z'))).toThrowError(expect.objectContaining({statusCode:409}))
 expect(()=>validarOfertaEspera([oferta],{...request,inicio:'2026-11-02T11:00',ofertaToken:undefined},now)).not.toThrow()
})
it('consome a oferta por token e cliente dentro da transação; recusa cliente alheia e consumo repetido',async()=>{
 const { PrismaAgendaTx }=await import('@/modules/agenda/infrastructure/PrismaAgendaTx')
 const { vi }=await import('vitest')
 let count=1
 const updateMany=vi.fn(async()=>({count}))
 const tx=new PrismaAgendaTx({listaEspera:{findMany:async()=>[oferta],updateMany}} as unknown as import('@prisma/client').Prisma.TransactionClient,{salonId:'s',actorId:'public:c',role:'public'})
 await expect(tx.garantirEspera('alheia','serv','p',new Date('2026-11-02T10:00Z'),now,'secreto')).rejects.toMatchObject({statusCode:409})
 expect(updateMany).not.toHaveBeenCalled()
 await tx.garantirEspera('c','serv','p',new Date('2026-11-02T10:00Z'),now,'secreto')
 expect(updateMany).toHaveBeenCalledWith({where:{id:'e',salonId:'s',status:'avisada',reservadoAte:{gt:now},ofertaToken:'secreto'},data:{status:'garantiu'}})
 count=0
 await expect(tx.garantirEspera('c','serv','p',new Date('2026-11-02T10:00Z'),now,'secreto')).rejects.toMatchObject({statusCode:409})
})
it('balcão mostra a reserva da fila e não oferece o intervalo como lacuna',async()=>{
 const {montarHoje}=await import('@/modules/agenda/application/queries/balcao')
 const result=montarHoje({salon:{id:'s',timeZone:null,horaAbertura:540,horaFechamento:720},profissionais:[{id:'p',nome:'Ana'}],horarios:[],feriados:[],agendamentos:[],faltas:{},reservasEspera:[{id:'e',inicio:'2026-11-02T10:00',profissionalId:'p',duracaoMin:60,reservadoAte:'2026-10-30T10:30:00.000Z',rotulo:'reservado para a lista de espera'}]},'2026-11-02',now)
 expect(result.reservasEspera).toHaveLength(1)
 expect(result.lacunas.map(x=>[x.inicio,x.fim])).toEqual([['2026-11-02T09:00:00','2026-11-02T10:00:00'],['2026-11-02T11:00:00','2026-11-02T12:00:00']])
 expect(result.reservasEspera[0]).not.toHaveProperty('ofertaToken')
})
