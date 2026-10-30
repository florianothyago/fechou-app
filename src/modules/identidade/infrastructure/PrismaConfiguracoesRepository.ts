import { Prisma, type PrismaClient } from '@prisma/client'
import { db } from '@/lib/db'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import { ForbiddenError, NotFoundError, ConflictError } from '@/shared/errors/domain-errors'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { normalizeSalonChanges } from '../domain/IdentityPolicy'
import type { ConfigDados, ConfigSecao } from '../application/configuracoes'

type Client = Prisma.TransactionClient
export class PrismaConfiguracoesRepository {
 constructor(private readonly client: PrismaClient = db) {}
 private async read(tx: Client, salonId: string, secao: ConfigSecao) {
  const s = await tx.salon.findUnique({where:{id:salonId}})
  if (!s) throw new NotFoundError('Salão não encontrado')
  switch(secao) {
   case 'salao': return {whatsapp:s.whatsapp,instagram:s.instagram,id:s.id,nome:s.nome,slug:s.slug,endereco:s.endereco,comoChegar:s.comoChegar,comodidades:s.comodidades ?? [],tema:s.tema,timeZone:s.timeZone,horaAbertura:s.horaAbertura,horaFechamento:s.horaFechamento,cicloRetornoPadraoDias:s.cicloRetornoPadraoDias,cooldownPromoDias:s.cooldownPromoDias,reativacaoAuto:s.reativacaoAuto,webhookUrl:s.webhookUrl,webhookConfigurado:!!s.webhookSecret}
   case 'agenda-online': return {janelaReservaDias:s.janelaReservaDias,antecedenciaReservaMin:s.antecedenciaReservaMin,limiteCancelamentoLinkMin:s.limiteCancelamentoLinkMin,listaEsperaAtiva:s.listaEsperaAtiva,listaEsperaPrazoMin:s.listaEsperaPrazoMin}
   case 'mensagens': return {aniversarioAtivo:s.aniversarioAtivo,aniversarioTexto:s.aniversarioTexto}
   case 'dinheiro': return {trocoInicialCentavos:s.trocoInicialCentavos,categoriasDespesa:s.categoriasDespesa}
   case 'horarios': {
    const [horarios,feriados] = await Promise.all([tx.horarioFuncionamento.findMany({where:{salonId},orderBy:{diaSemana:'asc'},select:{diaSemana:true,abreMin:true,fechaMin:true}}),tx.feriado.findMany({where:{salonId},orderBy:{data:'asc'},select:{data:true,nome:true,fechado:true,abreMin:true,fechaMin:true}})])
    return {horarios:horarios.length ? horarios : Array.from({length:7},(_,diaSemana)=>({diaSemana,abreMin:s.horaAbertura,fechaMin:s.horaFechamento})), feriados, legado:horarios.length===0}
   }
  }
 }
 async get(ctx: TenantRequestContext, secao: ConfigSecao) { return this.read(this.client,ctx.salonId,secao) }
 async historico(ctx: TenantRequestContext) {
  const rows=await this.client.configuracaoHistorico.findMany({where:{salonId:ctx.salonId},orderBy:[{criadoEm:'desc'},{id:'desc'}]})
  const users=await this.client.usuario.findMany({where:{salonId:ctx.salonId,id:{in:rows.map(r=>r.usuarioId)}},select:{id:true,nome:true}})
  const names=new Map(users.map(u=>[u.id,u.nome]))
  return rows.map(r=>({...r,autora:names.get(r.usuarioId) ?? null}))
 }
 async update(ctx:TenantRequestContext, secao:ConfigSecao, dados:ConfigDados) {
  return withSerializableTx(this.client,async tx=>{
   const user=await tx.usuario.findUnique({where:{id:ctx.userId,salonId:ctx.salonId},select:{papel:true,profissionalId:true}})
   if(!user || user.papel !== 'gestor' || user.profissionalId !== null) throw new ForbiddenError('Sessão inválida')
   const antes=await this.read(tx,ctx.salonId,secao)
   if(secao==='horarios') {
    const horarios=dados.horarios as Array<{diaSemana:number;abreMin:number|null;fechaMin:number|null}>
    const feriados=dados.feriados as Array<{data:string;nome:string;fechado:boolean;abreMin:number|null;fechaMin:number|null}>
    await tx.horarioFuncionamento.deleteMany({where:{salonId:ctx.salonId}})
    await tx.feriado.deleteMany({where:{salonId:ctx.salonId}})
    if(horarios.length) await tx.horarioFuncionamento.createMany({data:horarios.map(x=>({salonId:ctx.salonId,diaSemana:x.diaSemana,abreMin:x.abreMin,fechaMin:x.fechaMin}))})
    if(feriados.length) await tx.feriado.createMany({data:feriados.map(x=>({salonId:ctx.salonId,data:x.data,nome:x.nome.trim(),fechado:x.fechado,abreMin:x.abreMin??null,fechaMin:x.fechaMin??null}))})
   } else {
    let update: Prisma.SalonUpdateInput = dados as Prisma.SalonUpdateInput
    if(secao==='salao') {
     const current=await tx.salon.findUnique({where:{id:ctx.salonId}})
     if(!current)throw new NotFoundError('Salão não encontrado')
     const {whatsapp,instagram,timeZone,endereco,comoChegar,comodidades,...rest}=dados
     update={...normalizeSalonChanges(current,rest), ...(whatsapp!==undefined?{whatsapp:whatsapp as string|null}:{}),...(instagram!==undefined?{instagram:instagram as string|null}:{}), ...(timeZone !== undefined ? {timeZone:timeZone as string} : {}), ...(endereco !== undefined ? {endereco:endereco as string | null} : {}), ...(comoChegar !== undefined ? {comoChegar:comoChegar as string | null} : {}), ...(comodidades !== undefined ? {comodidades:comodidades === null ? Prisma.DbNull : comodidades as string[]} : {})}
     if(update.slug && await tx.salon.findFirst({where:{slug:update.slug as string,id:{not:ctx.salonId}}})) throw new ConflictError('Slug já em uso')
    }
    await tx.salon.update({where:{id:ctx.salonId},data:update})
   }
   const depois=await this.read(tx,ctx.salonId,secao)
   await tx.configuracaoHistorico.create({data:{salonId:ctx.salonId,usuarioId:ctx.userId,secao,antes:antes as Prisma.InputJsonValue,depois:depois as Prisma.InputJsonValue}})
   return depois
  })
 }
}
