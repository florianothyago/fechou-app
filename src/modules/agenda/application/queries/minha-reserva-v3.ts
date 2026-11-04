import { ConflictError, ForbiddenError, NotFoundError } from '@/shared/errors/domain-errors'
import type { AgendaActor } from '../ports/IAgendaRepository'
import type { PublicBookingSummary } from '../ports/IAgendaReadRepository'
import { instanteReserva, validarPrazoLink } from './regras-publicas-v3'
import { maisDias } from './balcao'
export type DetalheReserva={cliente?:{nome:string}|null;id:string;salonId:string;publicActorId:string|null;dataHora:Date;status:string;profissionalId:string;servicoId:string;profissional:{id:string;nome:string};servico:{precoBase:number};adicionais:{adicional:{id:string;nome:string;preco:number}}[];salon:{slug:string;timeZone:string|null;whatsapp?:string|null;limiteCancelamentoLinkMin:number;endereco:string|null;comoChegar:string|null;janelaReservaDias:number}}
export function contatoWhatsapp(numero:string|null|undefined){const d=numero?.replace(/\D/g,'')??'';return d?`https://wa.me/${d.startsWith('55')&&d.length>=12?d:'55'+d}`:''}
export async function detalheAutorizado(actor:AgendaActor,id:string,load:()=>Promise<DetalheReserva|null>){
 if(actor.role!=='public'||actor.bookingId!==id) throw new ForbiddenError()
 const a=await load()
 if(!a) throw new NotFoundError()
 if(a.salonId!==actor.salonId||a.publicActorId!==actor.actorId) throw new ForbiddenError()
 return a
}
export function ampliarResumo(summary:PublicBookingSummary,a:DetalheReserva) {
 return {...summary,clientePrimeiroNome:a.cliente?.nome.trim().split(/\s+/)[0]||null,salao:{whatsapp:a.salon.whatsapp??null},adicionais:a.adicionais.map(x=>({id:x.adicional.id,nome:x.adicional.nome})),podeAlterarAte:new Date(instanteReserva(a.dataHora.toISOString(),a.salon.timeZone).getTime()-a.salon.limiteCancelamentoLinkMin*60000).toISOString(),endereco:a.salon.endereco,comoChegar:a.salon.comoChegar,valorEstimado:Math.round((a.servico.precoBase+a.adicionais.reduce((sum,x)=>sum+x.adicional.preco,0))*100)/100}
}
export async function ofertarHorarios(a:DetalheReserva,load:(data:string)=>Promise<{horarios?:{inicio:string;profissionalId:string}[]}>,now:Date) {
 try {validarPrazoLink(a.dataHora.toISOString(),a.salon,now)} catch(error) {if(error instanceof ConflictError) Object.assign(error,{contatoSalao:contatoWhatsapp(a.salon.whatsapp)});throw error}
 if(a.status!=='agendado') return {ofertas:[]}
 const ofertas:{inicio:string;profissional:{id:string;nome:string}}[]=[],dia=a.dataHora.toISOString().slice(0,10)
 // Próximos dias em ordem, dentro da janela pública; a reserva atual não é oferta.
 for(let i=0;i<=Math.min(60,a.salon.janelaReservaDias)&&ofertas.length<3;i++) {
  const d=maisDias(dia,i),r=await load(d)
  for(const h of r.horarios??[]) if(h.profissionalId===a.profissionalId&&h.inicio!==a.dataHora.toISOString().slice(0,16)&&ofertas.length<3) ofertas.push({inicio:h.inicio,profissional:a.profissional})
 }
 return {ofertas}
}
