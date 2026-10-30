import {db} from '@/lib/db'
import {brazilPhone} from '@/modules/clientes'
import {ForbiddenError,NotFoundError} from '@/shared/errors/domain-errors'
import {withSerializableTx} from '@/shared/serializable-retry/with-serializable-tx'
import {duracaoTotalAgendamento} from '@/lib/agenda-duration'
import type {AgendaActor} from '../application/ports/IAgendaRepository'
import {PrismaAgendaTx} from './PrismaAgendaTx'
export async function resumoBot(actor:AgendaActor,id:string){
 if(actor.role!=='bot'||!actor.botKeyHash||!actor.telefoneConversa)throw new ForbiddenError()
 return withSerializableTx(db,async tx=>{
  const port=new PrismaAgendaTx(tx,actor)
  if(!await port.botAuthorized(actor.botKeyHash!,actor.telefoneConversa!,new Date()))throw new ForbiddenError()
  const a=await port.loadBooking(id)
  if(!a||a.salonId!==actor.salonId||a.cliente.salonId!==actor.salonId||a.servico.salonId!==actor.salonId||a.profissional.salonId!==actor.salonId||a.adicionais.some(x=>x.adicional.salonId!==actor.salonId)||brazilPhone(a.cliente.telefone)!==actor.telefoneConversa)throw new NotFoundError()
  return {id:a.id,status:a.status,dataHoraCivil:a.dataHora.toISOString().slice(0,19),duracaoMinutos:duracaoTotalAgendamento(a),profissional:{id:a.profissional.id,nome:a.profissional.nome},servico:{id:a.servico.id,nome:a.servico.nome},adicionais:a.adicionais.map(x=>({id:x.adicional.id,nome:x.adicional.nome}))}
 })
}
