import type { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { identidade,assertActiveIdentity } from '@/modules/identidade'
import { NotFoundError,ValidationError } from '@/shared/errors/domain-errors'
import { instantToCivilDate,instantToCivilDateTime,toIanaTimeZone,toInstant } from '@/shared/civil-time'
import { requireRole,type TenantRequestContext } from '@/shared/http/tenant-context'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import { agregarOrigens } from '../application/origens-v3'
import { projetarClienteLinha,validarCuidado,validarPerfilCliente } from '../application/ficha-v3'
export class PrismaFichaV3 {
 private async autorizar(ctx:TenantRequestContext){await identidade.authorizeActiveSession(ctx)}
 private async autorizarTx(tx:Prisma.TransactionClient,ctx:TenantRequestContext){
  const u=await tx.usuario.findUnique({where:{id:ctx.userId,salonId:ctx.salonId},select:{id:true,salonId:true,papel:true,profissionalId:true,profissional:{select:{salonId:true,ativo:true}}}})
  assertActiveIdentity(ctx,u?{userId:u.id,salonId:u.salonId,papel:u.papel,profissionalId:u.profissionalId,professionalSalonId:u.profissional?.salonId??null,professionalActive:u.profissional?.ativo??null}:null)
 }
 private where(ctx:TenantRequestContext,id?:string){return {salonId:ctx.salonId,ativo:true,nome:{not:'Bloqueio de Horario'},...(id?{id}:{}),...(ctx.role==='profissional'?{agendamentos:{some:{salonId:ctx.salonId,profissionalId:ctx.profissionalId??'',status:'finalizado'}}}:{})}}
 private async ler(ctx:TenantRequestContext,id?:string,q=''){
  await this.autorizar(ctx)
  const salao=await db.salon.findUnique({where:{id:ctx.salonId},select:{timeZone:true,cicloRetornoPadraoDias:true}})
  if(!salao)throw new NotFoundError()
  const today=salao.timeZone?instantToCivilDate(toInstant(new Date()),toIanaTimeZone(salao.timeZone)):new Date().toISOString().slice(0,10)
  const hoje=new Date(today+'T00:00Z')
  const rows=await db.cliente.findMany({where:{...this.where(ctx,id),...(q?{OR:[{nome:{contains:q,mode:'insensitive'}},{telefone:{contains:q}}]}:{})},orderBy:{id:'asc'},include:{
   agendamentos:{where:{salonId:ctx.salonId},orderBy:[{dataHora:'desc'},{id:'asc'}],select:{id:true,dataHora:true,status:true,servico:{select:{id:true,nome:true}},profissional:{select:{id:true,nome:true}},pagamentos:ctx.role==='gestor'?{select:{valorTotal:true}}:false}},
  }})
  return {salao,hoje,rows}
 }
 async origens(ctx:TenantRequestContext,now=new Date()){
  requireRole(ctx,['gestor']);await this.autorizar(ctx)
  const salon=await db.salon.findUnique({where:{id:ctx.salonId},select:{timeZone:true}})
  if(!salon)throw new NotFoundError('Salão não encontrado')
  const mes=(salon.timeZone?instantToCivilDate(toInstant(now),toIanaTimeZone(salon.timeZone)):now.toISOString().slice(0,10)).slice(0,7)
  const rows=await db.cliente.findMany({where:{salonId:ctx.salonId,ativo:true,nome:{not:'Bloqueio de Horario'}},select:{origem:true,agendamentos:{where:{salonId:ctx.salonId},orderBy:[{createdAt:'asc'},{id:'asc'}],take:1,select:{createdAt:true,origem:true,publicActorId:true}}}})
  return agregarOrigens(rows,mes,salon.timeZone)
 }
 async listar(ctx:TenantRequestContext,q:URLSearchParams){
  requireRole(ctx,['gestor','recepcionista'])
  const search=q.get('q')??'',ritmo=q.get('ritmo'),cursor=q.get('cursor')??''
  if(search.length>100||cursor.length>300||ritmo&&!['em_dia','perto','passou','novo'].includes(ritmo))throw new ValidationError('Filtro inválido')
  let after='';try{after=cursor?Buffer.from(cursor,'base64url').toString('utf8'):''}catch{throw new ValidationError('Cursor inválido')}
  const d=await this.ler(ctx,undefined,search)
  const itens=d.rows.filter(c=>c.id>after).map(c=>this.linha(c,ctx,d.hoje,d.salao.cicloRetornoPadraoDias)).filter(c=>!ritmo||c.ritmo===ritmo)
  const page=itens.slice(0,50)
  return {itens:page,nextCursor:itens.length>50?Buffer.from(page[49].id).toString('base64url'):null}
 }
 private linha(c:Awaited<ReturnType<PrismaFichaV3['ler']>>['rows'][number],ctx:TenantRequestContext,hoje:Date,ciclo:number){
  const finalizados=c.agendamentos.filter(a=>a.status==='finalizado')
  const ultimo=finalizados[0]
  return projetarClienteLinha({
    ...c,
    visitas:finalizados.map(a=>a.dataHora),
    faltasRecentes:c.agendamentos.filter(a=>['nao_compareceu','no_show','nao-compareceu'].includes(a.status)&&a.dataHora>=new Date(hoje.getTime()-180*86400000)).length,
    ultimoServico:ultimo?.servico?.nome??null,
    ultimoProfissional:ultimo?.profissional?.nome??null,
    ...(ctx.role==='gestor'?{totalGasto:Math.round(finalizados.reduce((s,a)=>s+(a.pagamentos??[]).reduce((v,p)=>v+p.valorTotal,0),0)*100)/100}:{})
  },ctx.role,hoje,ciclo)
 }
 async ficha(ctx:TenantRequestContext,id:string){
  requireRole(ctx,['gestor','recepcionista','profissional'])
  const d=await this.ler(ctx,id),c=d.rows[0]
  if(!c)throw new NotFoundError('Cliente não encontrada ou sem vínculo autorizado')
  const [cuidados,anotacoes]=await Promise.all([
   db.clienteCuidado.findMany({where:{salonId:ctx.salonId,clienteId:id,removidoEm:null},select:{id:true,tipo:true,texto:true,consentimentoEm:true,consentimentoOrigem:true},orderBy:{consentimentoEm:'desc'}}),
   db.clienteAnotacaoTecnica.findMany({where:{salonId:ctx.salonId,clienteId:id,autorProfissional:{salonId:ctx.salonId}},select:{id:true,texto:true,autorProfissional:{select:{id:true,nome:true}},criadoEm:true},orderBy:{criadoEm:'desc'}}),
  ])
  const historico=c.agendamentos.map(a=>({agendamentoId:a.id,data:a.dataHora.toISOString().slice(0,16),servico:a.servico,profissional:a.profissional,status:a.status,...(ctx.role==='gestor'?{valor:(a.pagamentos??[]).reduce((s,p)=>s+p.valorTotal,0)}:{})}))
  const agora=d.salao.timeZone?instantToCivilDateTime(toInstant(new Date()),toIanaTimeZone(d.salao.timeZone)):new Date().toISOString().slice(0,19)
  const proximo=historico.filter(a=>['agendado','confirmado','em_atendimento','em_andamento'].includes(a.status)&&a.data>=agora.slice(0,16)).sort((a,b)=>a.data.localeCompare(b.data))[0]
  return {...this.linha(c,ctx,d.hoje,d.salao.cicloRetornoPadraoDias),email:c.email,origem:c.origem,optOutComunicacao:c.optOutComunicacao,cuidados,anotacoes:anotacoes.map(a=>({id:a.id,texto:a.texto,autor:a.autorProfissional,criadoEm:a.criadoEm.toISOString()})),historico,proximo:proximo?{agendamentoId:proximo.agendamentoId,data:proximo.data,servico:proximo.servico,profissional:proximo.profissional}:null}
 }
 async atualizar(ctx:TenantRequestContext,id:string,input:unknown){
  requireRole(ctx,['gestor','recepcionista']);await this.autorizar(ctx);const data=validarPerfilCliente(input)
  return withSerializableTx(db,async tx=>{
   await this.autorizarTx(tx,ctx)
   if(!await tx.cliente.findFirst({where:this.where(ctx,id),select:{id:true}}))throw new NotFoundError('Cliente não encontrada')
   await tx.cliente.update({where:{id,salonId:ctx.salonId},data});return {ok:true}
  })
 }
 async cuidado(ctx:TenantRequestContext,id:string,input:unknown,remover=false){
  requireRole(ctx,['gestor','recepcionista']);await this.autorizar(ctx);const data=remover?null:validarCuidado(input)
  return withSerializableTx(db,async tx=>{
   await this.autorizarTx(tx,ctx)
   if(!await tx.cliente.findFirst({where:this.where(ctx,id),select:{id:true}}))throw new NotFoundError('Cliente não encontrada')
   if(remover){await tx.clienteCuidado.updateMany({where:{salonId:ctx.salonId,clienteId:id,removidoEm:null},data:{removidoEm:new Date()}});return {ok:true}}
   const row=await tx.clienteCuidado.create({data:{salonId:ctx.salonId,clienteId:id,...data!,consentimentoEm:new Date()},select:{id:true}})
   return {id:row.id}
  })
 }
}
