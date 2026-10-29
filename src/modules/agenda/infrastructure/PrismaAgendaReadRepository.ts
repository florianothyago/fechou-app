import { OCCUPIED_APPOINTMENT_STATUSES } from '@/lib/agenda-status'
import { db } from '@/lib/db'
import type { AgendaPeriod,IAgendaReadRepository } from '../application/ports/IAgendaReadRepository'
export class PrismaAgendaReadRepository implements IAgendaReadRepository {
 salonBySlug(slug: string) { return db.salon.findUnique({where:{slug}}) }
 salonById(salonId: string) { return db.salon.findUnique({where:{id:salonId},select:{id:true,nome:true,slug:true,horaAbertura:true,horaFechamento:true,timeZone:true}}) }
 professional(salonId: string, id: string) { return db.profissional.findFirst({where:{id,salonId,ativo:true},select:{id:true,nome:true,tipoVinculo:true}}) }
 professionals(salonId: string) { return db.profissional.findMany({where:{salonId,ativo:true},select:{id:true,nome:true,tipoVinculo:true},orderBy:{nome:'asc'}}) }
 services(salonId: string) { return db.servico.findMany({where:{salonId,ativo:true},include:{upsells:{where:{adicional:{is:{salonId,ativo:true}}},include:{adicional:true}}},orderBy:{nome:'asc'}}) }
 private where(period: AgendaPeriod) { return {salonId:period.salonId,dataHora:{gte:period.start,lt:period.end},...(period.profissionalId?{profissionalId:period.profissionalId}:{}),...(period.occupiedOnly?{status:{in:OCCUPIED_APPOINTMENT_STATUSES}}:{})} }
 appointments(period: AgendaPeriod) { return db.agendamento.findMany({where:this.where(period),include:{cliente:true,profissional:true,servico:true,adicionais:{include:{adicional:true}}},orderBy:{dataHora:'asc'}}) }
 dates(period: AgendaPeriod) { return db.agendamento.findMany({where:this.where(period),select:{dataHora:true}}) }
 publicBookingById(salonId: string, bookingId: string) {
  return db.agendamento.findFirst({
   where: { id: bookingId, salonId },
   select: {
    id: true,
    salonId: true,
    publicActorId: true,
    status: true,
    dataHora: true,
    duracaoMinutos: true,
    profissional: { select: { id: true, salonId: true, nome: true } },
    servico: { select: { id: true, salonId: true, nome: true, duracaoMinutos: true } },
    adicionais: { select: { adicional: { select: { salonId: true, duracaoMinutos: true } } } },
   },
  })
 }
}
