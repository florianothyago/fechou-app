import { db } from '@/lib/db'
import { ConflictError,ForbiddenError,NotFoundError,ValidationError } from '@/shared/errors/domain-errors'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import type { IIdentidadeRepository,SalonConfigInput } from '../application/ports/IIdentidadeRepository'
import type { IdentityRole } from '../application/ports/IdentidadeResults'
import { normalizeEmail, validateHours,validateSlug } from '../domain/IdentityPolicy'
export class PrismaIdentidadeRepository implements IIdentidadeRepository{
 async activeIdentity(ctx:TenantRequestContext){
  const user=await db.usuario.findUnique({
   where:{id:ctx.userId,salonId:ctx.salonId},
   select:{id:true,salonId:true,profissionalId:true,profissional:{select:{salonId:true,ativo:true}}},
  })
  if(!user)return null
  return {
   userId:user.id,
   salonId:user.salonId,
   profissionalId:user.profissionalId??null,
   professionalSalonId:user.profissional?.salonId??null,
   professionalActive:user.profissional?.ativo??null,
  }
 }
 salon(salonId:string){return db.salon.findUnique({where:{id:salonId}})}
 userByEmail(email:string){return db.usuario.findUnique({where:{email:normalizeEmail(email)},include:{profissional:true}})}
 register(input:{nome:string;email:string;senhaHash:string;nomeSalao:string;slug:string}){
  const email=normalizeEmail(input.email)
  return withSerializableTx(db,async tx=>{
   if(await tx.usuario.findUnique({where:{email}}))throw new ConflictError('Email ja cadastrado')
   if(await tx.salon.findUnique({where:{slug:input.slug}}))throw new ConflictError('Link ja esta em uso, escolha outro')
   const salao=await tx.salon.create({data:{nome:input.nomeSalao,slug:input.slug}})
   const usuario=await tx.usuario.create({data:{email,nome:input.nome,senha:input.senhaHash,salonId:salao.id}})
   return {salao,usuario}
  })
 }
 async inviteTarget(salonId:string,profissionalId:string,email:string){
  const normalizedEmail=normalizeEmail(email)
  const professional=await db.profissional.findFirst({where:{id:profissionalId,salonId,ativo:true},include:{salon:true}})
  if(!professional||professional.ativo===false)throw new NotFoundError('Profissional nao encontrado')
  if(await db.usuario.findUnique({where:{email:normalizedEmail}}))throw new ConflictError('Email ja cadastrado')
  if(await db.usuario.findFirst({where:{profissionalId,salonId}}))throw new ConflictError('Este profissional ja tem acesso ao sistema')
  return professional
 }
 accept(salonId:string,profissionalId:string,email:string,passwordHash:string){
  const normalizedEmail=normalizeEmail(email)
  return withSerializableTx(db,async tx=>{
   const professional=await tx.profissional.findFirst({where:{id:profissionalId,salonId,ativo:true}})
   if(!professional||professional.ativo===false)throw new ForbiddenError('Profissional inativa ou nao encontrada')
   if(await tx.usuario.findUnique({where:{email:normalizedEmail}}))throw new ConflictError('Email ja cadastrado')
   if(await tx.usuario.findFirst({where:{profissionalId,salonId}}))throw new ConflictError('Este profissional ja tem acesso ao sistema')
   return tx.usuario.create({data:{email:normalizedEmail,nome:professional.nome,senha:passwordHash,salonId,profissionalId}})
  })
 }
 async me(ctx:TenantRequestContext){
  const user=await db.usuario.findUnique({where:{id:ctx.userId,salonId:ctx.salonId},include:{profissional:true}})
  if(!user)throw new NotFoundError('Usuario nao encontrado')
  const profissionalId=user.profissionalId??null
  const papel:IdentityRole=profissionalId?'profissional':'gestor'
  if(papel!==ctx.role||profissionalId!==ctx.profissionalId)throw new ForbiddenError('Sessao nao corresponde ao usuario atual')
  const profissional=user.profissional
  if(profissionalId&&(!profissional||profissional.id!==profissionalId||profissional.salonId!==ctx.salonId||!profissional.ativo))throw new ForbiddenError('Profissional inativa ou de outro salão')
  const salao=await db.salon.findUnique({where:{id:ctx.salonId},select:{nome:true,slug:true}})
  if(!salao)throw new NotFoundError('Salao nao encontrado')
  return {id:user.id,salonId:user.salonId,nome:user.nome,email:user.email,papel,profissionalId,profissional:profissionalId?profissional:null,salao}
 }
 async config(ctx:TenantRequestContext,input?:SalonConfigInput){
  if(!input){const s=await db.salon.findUnique({where:{id:ctx.salonId}});if(!s)throw new NotFoundError('Salao nao encontrado');return {id:s.id,nome:s.nome,slug:s.slug,tema:s.tema,horaAbertura:s.horaAbertura,horaFechamento:s.horaFechamento,cicloRetornoPadraoDias:s.cicloRetornoPadraoDias,cooldownPromoDias:s.cooldownPromoDias,reativacaoAuto:s.reativacaoAuto,webhookUrl:s.webhookUrl,webhookConfigurado:!!s.webhookSecret}}
  return withSerializableTx(db,async tx=>{
   const s=await tx.salon.findUnique({where:{id:ctx.salonId}});if(!s)throw new NotFoundError('Salao nao encontrado')
   validateHours(Number(input.horaAbertura??s.horaAbertura),Number(input.horaFechamento??s.horaFechamento))
   const data:SalonConfigInput={}
   for(const key of ['cicloRetornoPadraoDias','cooldownPromoDias'] as const)if(input[key]!==undefined){const n=Number(input[key]);if(!Number.isInteger(n)||n<(key==='cooldownPromoDias'?0:1)||n>2147483647)throw new ValidationError('Parâmetro de retenção inválido');data[key]=n}
   if(input.reativacaoAuto!==undefined){if(typeof input.reativacaoAuto!=='boolean')throw new ValidationError('Automação inválida');data.reativacaoAuto=input.reativacaoAuto}
   if(input.webhookUrl!==undefined){if(input.webhookUrl!==null&&input.webhookUrl!==''){let url:URL;try{url=new URL(String(input.webhookUrl))}catch{throw new ValidationError('URL do webhook inválida')};if(url.protocol!=='https:'||url.username||url.password||url.hash)throw new ValidationError('Webhook deve usar HTTPS sem credenciais ou fragmentos na URL')};data.webhookUrl=input.webhookUrl||null}
   if(input.webhookSecret!==undefined)data.webhookSecret=input.webhookSecret?String(input.webhookSecret):null

   if(input.nome!==undefined){if(!String(input.nome).trim())throw new ValidationError('nome nao pode ser vazio');data.nome=String(input.nome).trim()}
   if(input.slug!==undefined){const slug=String(input.slug).toLowerCase().trim();validateSlug(slug);if(await tx.salon.findFirst({where:{slug,id:{not:ctx.salonId}}}))throw new ConflictError('slug ja em uso');data.slug=slug}
   if(input.horaAbertura!==undefined)data.horaAbertura=Number(input.horaAbertura)
   if(input.horaFechamento!==undefined)data.horaFechamento=Number(input.horaFechamento)
   const updated=await tx.salon.update({where:{id:ctx.salonId},data})
   return {id:updated.id,nome:updated.nome,slug:updated.slug,tema:updated.tema,horaAbertura:updated.horaAbertura,horaFechamento:updated.horaFechamento}
  })
 }
 async onboarding(ctx:TenantRequestContext){const salonId=ctx.salonId
  const [profissionais,servicos,reguas]=await Promise.all([db.profissional.count({where:{salonId,ativo:true}}),db.servico.count({where:{salonId,ativo:true}}),db.reguaComissao.count({where:{servico:{salonId}}})])
  return {completo:profissionais>0&&servicos>0&&reguas>0,profissionais,servicos,reguas}
 }
}
