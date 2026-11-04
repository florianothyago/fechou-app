import { db } from '@/lib/db'
import { bookingGrant, hashCodigoCurto } from '@/shared/http/public-booking'
import { NotFoundError } from '@/shared/errors/domain-errors'
export async function resolverLinkReservaCurta(codigo:string,now=new Date()){
 if(!/^[A-Za-z0-9_-]{24}$/.test(codigo))throw new NotFoundError()
 const link=await db.linkReservaCurta.findUnique({where:{codigoHash:hashCodigoCurto(codigo)},include:{salon:{select:{slug:true}},agendamento:{select:{id:true,salonId:true,publicActorId:true}}}})
 if(!link||link.expiraEm<=now||link.agendamento.salonId!==link.salonId||link.agendamento.publicActorId!==link.actorId)throw new NotFoundError()
 const token=await bookingGrant(link.actorId,link.salonId,link.agendamento.id)
 return `/${link.salon.slug}/reagendar/${encodeURIComponent(link.agendamento.id)}?token=${encodeURIComponent(token)}&c=${encodeURIComponent(codigo)}`
}
