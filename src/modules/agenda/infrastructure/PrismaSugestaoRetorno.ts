import { db } from '@/lib/db'
import { identidade } from '@/modules/identidade'
import { retention } from '@/modules/clientes'
import { ForbiddenError, NotFoundError, ValidationError } from '@/shared/errors/domain-errors'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { civilAgora } from '../application/queries/balcao'
import { montarSugestaoRetorno } from '../application/queries/sugestao-retorno'
import { disponibilidadeV3 } from './PrismaDisponibilidadeV3'

export async function sugestaoRetorno(ctx:TenantRequestContext,clienteId:string,profissionalId:string,now=new Date()) {
 if(!profissionalId)throw new ValidationError('Informe profissionalId')
 if(ctx.role==='profissional'&&ctx.profissionalId!==profissionalId)throw new ForbiddenError()
 await identidade.authorizeActiveSession(ctx)
 const [cliente,salon,profissional]=await Promise.all([
  db.cliente.findFirst({where:{id:clienteId,salonId:ctx.salonId,ativo:true},select:{id:true}}),
  db.salon.findFirst({where:{id:ctx.salonId},select:{slug:true,timeZone:true,janelaReservaDias:true,cicloRetornoPadraoDias:true}}),
  db.profissional.findFirst({where:{id:profissionalId,salonId:ctx.salonId,ativo:true},select:{id:true}}),
 ])
 if(!cliente||!salon||!profissional)throw new NotFoundError()
 const visits=await db.agendamento.findMany({where:{salonId:ctx.salonId,clienteId,status:'finalizado',...(ctx.role==='profissional'?{profissionalId}: {})},select:{dataHora:true,profissionalId:true,servicoId:true},orderBy:[{dataHora:'desc'},{id:'asc'}]})
 const last=visits.find(v=>v.profissionalId===profissionalId)
 if(!last)throw new NotFoundError('Nenhum atendimento finalizado com esta profissional')
 const hoje=civilAgora(now,salon.timeZone).slice(0,10)
 const cicloDias=retention({ativo:true,optOutComunicacao:false,telefone:null,datasVisitasFinalizadasUTC:visits.map(v=>v.dataHora),temAgendamentoFuturoAtivo:false,dataUltimoDisparoPromoOuReativacaoUTC:null,hojeUTC:new Date(hoje+'T00:00:00Z'),cicloDefaultSalaoDias:salon.cicloRetornoPadraoDias}).cicloEsperadoDias
 const result=await montarSugestaoRetorno({ultima:last.dataHora.toISOString().slice(0,10),hoje,cicloDias,janelaDias:salon.janelaReservaDias},data=>disponibilidadeV3({slug:salon.slug,servicoId:last.servicoId,profissionalId,adicionais:[],data},now))
 return {...result,servicoId:last.servicoId,profissionalId}
}
