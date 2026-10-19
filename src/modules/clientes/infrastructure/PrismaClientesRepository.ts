import {db} from '@/lib/db'
import {withSerializableTx} from '@/shared/serializable-retry/with-serializable-tx'
import {NotFoundError} from '@/shared/errors/domain-errors'
import type {TenantRequestContext} from '@/shared/http/tenant-context'
import type {IClientesRepository} from '../application/ports/IClientesRepository'
import {retention} from '../domain/RetentionPolicy'
export class PrismaClientesRepository implements IClientesRepository {
 async list(ctx:TenantRequestContext){return db.cliente.findMany({where:{salonId:ctx.salonId,ativo:true,nome:{not:'Bloqueio de Horario'}},select:{id:true,nome:true,telefone:true,optOutComunicacao:true},orderBy:{nome:'asc'}})}
 save(ctx:TenantRequestContext,input:{id?:string;nome:string;telefone?:string;optOutComunicacao?:boolean}){
  return withSerializableTx(db,async tx=>{
   if(input.id){
    if(!await tx.cliente.findFirst({where:{id:input.id,salonId:ctx.salonId,ativo:true}}))throw new NotFoundError('Cliente nao encontrado')
    return tx.cliente.update({where:{id:input.id,salonId:ctx.salonId},data:{nome:input.nome,...(input.telefone!==undefined?{telefone:input.telefone}:{}),...(input.optOutComunicacao!==undefined?{optOutComunicacao:input.optOutComunicacao}:{})},select:{id:true,nome:true,telefone:true,optOutComunicacao:true}})
   }
   return tx.cliente.create({data:{salonId:ctx.salonId,nome:input.nome,telefone:input.telefone??'',optOutComunicacao:input.optOutComunicacao??false,ativo:true},select:{id:true,nome:true,telefone:true,optOutComunicacao:true}})
  })
 }
 async queue(ctx:TenantRequestContext,now:Date){
  const salon=await db.salon.findUniqueOrThrow({where:{id:ctx.salonId}})
  const customers=await db.cliente.findMany({where:{salonId:ctx.salonId,ativo:true,nome:{not:'Bloqueio de Horario'}},include:{agendamentos:{where:{salonId:ctx.salonId,OR:[{status:'finalizado'},{status:{in:['agendado','confirmado','em_andamento','em_atendimento']},dataHora:{gte:now}}]},orderBy:{dataHora:'asc'}},mensagens:{where:{salonId:ctx.salonId,tipo:{in:['REATIVACAO','PROMOCAO']},status:'ENVIADO',enviadoEm:{not:null}},orderBy:{enviadoEm:'desc'},take:1}}})
  const items=customers.map(c=>({id:c.id,nome:c.nome,telefone:c.telefone,...retention({ativo:c.ativo,optOutComunicacao:c.optOutComunicacao,telefone:c.telefone,datasVisitasFinalizadasUTC:c.agendamentos.filter(a=>a.status==='finalizado').map(a=>a.dataHora),temAgendamentoFuturoAtivo:c.agendamentos.some(a=>a.status!=='finalizado'),dataUltimoDisparoPromoOuReativacaoUTC:c.mensagens[0]?.enviadoEm??null,hojeUTC:now,cicloDefaultSalaoDias:salon.cicloRetornoPadraoDias,cooldownDias:salon.cooldownPromoDias})}))
  return {clientes:items.filter(c=>c.elegivel).sort((a,b)=>b.atrasoRelativo-a.atrasoRelativo),bloqueados:items.filter(c=>!c.elegivel)}
 }
 async history(ctx:TenantRequestContext,id:string){
 const salonId=ctx.salonId
  // Verifica se cliente existe e pertence ao salao
  const cliente = await db.cliente.findFirst({
    where: { id, salonId, ativo: true },
  })
  if (!cliente) {
    throw new NotFoundError('Cliente nao encontrado')
  }

  // Busca todos os agendamentos do cliente
  const agendamentos = await db.agendamento.findMany({
    where: { clienteId: id, salonId },
    include: {
      profissional: { select: { nome: true } },
      servico: { select: { nome: true, precoBase: true } },
      adicionais: { include: { adicional: { select: { nome: true, preco: true } } } },
      pagamentos: { take: 1 },
    },
    orderBy: { dataHora: 'desc' },
  })

  const formatHora = (d: Date) =>
    d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone:'UTC' })
  const formatDate = (d: Date) =>
    d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: '2-digit', timeZone:'UTC' })

  const itens = agendamentos.map((a) => ({
    id: a.id,
    data: formatDate(new Date(a.dataHora)),
    horario: formatHora(new Date(a.dataHora)),
    profissional: a.profissional.nome,
    servico: a.servico.nome,
    adicionais: a.adicionais.map((ad) => ad.adicional.nome),
    status: a.status,
    valor: a.pagamentos[0]?.valorTotal ?? 0,
    formaPagamento: a.pagamentos[0]?.formaPagamento ?? '',
  }))

  // Calcula estatisticas
  const finalizados = agendamentos.filter((a) => a.status === 'finalizado')
  const totalGasto = finalizados.reduce(
    (sum, a) => sum + (a.pagamentos[0]?.valorTotal ?? 0),
    0
  )
  const cancelados = agendamentos.filter((a) => a.status === 'cancelado').length
  const naoCompareceu = agendamentos.filter((a) => a.status === 'nao_compareceu').length
  const ultimaVisita =
    finalizados.length > 0
      ? formatDate(new Date(finalizados[0].dataHora))
      : null

  return ({
    cliente: { id: cliente.id, nome: cliente.nome, telefone: cliente.telefone },
    estatisticas: {
      totalAtendimentos: finalizados.length,
      totalGasto: Math.round(totalGasto * 100) / 100,
      cancelados,
      naoCompareceu,
      ultimaVisita,
    },
    agendamentos: itens,
  })

 }
}
