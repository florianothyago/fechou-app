import { db } from '@/lib/db'
import type { IUnitOfWork } from '@/shared/application/ports/IUnitOfWork'
import { ConflictError,ForbiddenError,NotFoundError } from '@/shared/errors/domain-errors'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import { toIanaTimeZone } from '@/shared/civil-time'
import type { IdentityTx,IIdentidadeRepository,RegistrationTx,SalonConfigInput } from '../application/ports/IIdentidadeRepository'
import type { IdentityRole, OnboardingResult } from '../application/ports/IdentidadeResults'
import { normalizeEmail, normalizeSalonChanges } from '../domain/IdentityPolicy'
export class PrismaIdentidadeRepository implements IIdentidadeRepository{
 registrationUnitOfWork(): IUnitOfWork<RegistrationTx> {
  return {
   run: <R>(work: (tx: RegistrationTx) => Promise<R>): Promise<R> =>
    withSerializableTx(db, async (tx) => {
     const port: RegistrationTx = {
      emailTaken: async (email) => Boolean(await tx.usuario.findUnique({ where: { email } })),
      slugTaken: async (slug) => Boolean(await tx.salon.findUnique({ where: { slug } })),
      insertSalon: (nome, slug) => tx.salon.create({ data: { nome, slug, timeZone: 'America/Sao_Paulo' } }),
      insertManager: (salonId, input) =>
       tx.usuario.create({
        data: { email: input.email, nome: input.nome, senha: input.senhaHash, salonId, papel: 'gestor' },
       }),
     }
     return work(port)
    }),
  }
 }
 identityUnitOfWork(ctx: TenantRequestContext): IUnitOfWork<IdentityTx> {
  return {
   run: <R>(work: (tx: IdentityTx) => Promise<R>): Promise<R> =>
    withSerializableTx(db, async (tx) => {
     const port: IdentityTx = {
      activeProfessional: (id) =>
       tx.profissional.findFirst({ where: { id, salonId: ctx.salonId, ativo: true } }),
      emailTaken: async (email) => Boolean(await tx.usuario.findUnique({ where: { email } })),
      professionalHasUser: async (id) =>
       Boolean(await tx.usuario.findFirst({ where: { profissionalId: id, salonId: ctx.salonId } })),
      insertReceptionistUser: (input) => tx.usuario.create({data:{email:input.email,nome:input.nome,senha:input.senhaHash,salonId:ctx.salonId,papel:'recepcionista'}}),
      insertProfessionalUser: (input) =>
       tx.usuario.create({
        data: {
         email: input.email,
         nome: input.nome,
         senha: input.senhaHash,
         salonId: ctx.salonId,
         profissionalId: input.profissionalId,
         papel: 'profissional',
        },
       }),
      salon: async () => {
       const s = await tx.salon.findUnique({ where: { id: ctx.salonId } })
       if (!s) return null
       return {
        id: s.id,
        nome: s.nome,
        slug: s.slug,
        horaAbertura: s.horaAbertura,
        horaFechamento: s.horaFechamento,
        cicloRetornoPadraoDias: s.cicloRetornoPadraoDias,
        cooldownPromoDias: s.cooldownPromoDias,
        reativacaoAuto: s.reativacaoAuto,
        webhookUrl: s.webhookUrl,
        webhookSecret: s.webhookSecret,
       }
      },
      slugTakenByOtherSalon: async (slug) =>
       Boolean(await tx.salon.findFirst({ where: { slug, id: { not: ctx.salonId } } })),
      updateSalon: async (value) => {
       const current = await tx.salon.findUnique({ where: { id: ctx.salonId } })
       if (!current) throw new NotFoundError('Salão não encontrado')
       const updated = await tx.salon.update({ where: { id: ctx.salonId }, data: value })
       const safe = (s: typeof current) => ({nome:s.nome,slug:s.slug,horaAbertura:s.horaAbertura,horaFechamento:s.horaFechamento,cicloRetornoPadraoDias:s.cicloRetornoPadraoDias,cooldownPromoDias:s.cooldownPromoDias,reativacaoAuto:s.reativacaoAuto,webhookUrl:s.webhookUrl,webhookConfigurado:!!s.webhookSecret})
       await tx.configuracaoHistorico.create({data:{salonId:ctx.salonId,usuarioId:ctx.userId,secao:'salao',antes:safe(current),depois:safe(updated)}})
       return {
        id: updated.id,
        nome: updated.nome,
        slug: updated.slug,
        tema: updated.tema,
        horaAbertura: updated.horaAbertura,
        horaFechamento: updated.horaFechamento,
       }
      },
     }
     return work(port)
    }),
  }
 }
 private readonly teamSelect={id:true,salonId:true,email:true,nome:true,papel:true,profissionalId:true,sessoesValidasDesde:true} as const
 teamUsers(salonId:string){return db.usuario.findMany({where:{salonId,papel:{not:'gestor'},OR:[{profissionalId:null},{profissional:{ativo:true}}]},select:this.teamSelect,orderBy:{nome:'asc'}})}
 teamUser(salonId:string,alvo:{usuarioId?:string;profissionalId?:string}){
  if(!alvo.usuarioId&&!alvo.profissionalId)return Promise.resolve(null)
  return db.usuario.findFirst({where:{salonId,...(alvo.usuarioId?{id:alvo.usuarioId}:{profissionalId:alvo.profissionalId})},select:this.teamSelect})
 }
 // Filtra por salão, email e papel na própria escrita: o id vem de um link e nunca alcança outro salão ou gestora.
 async resetPassword(salonId:string,usuarioId:string,email:string,senhaHash:string,now:Date,expected:Date|null){
  return withSerializableTx(db,async tx=>{
   const next=new Date(Math.max(now.getTime(),(expected?.getTime()??0)+1))
   const {count}=await tx.usuario.updateMany({where:{id:usuarioId,salonId,email:normalizeEmail(email),papel:{not:'gestor'},sessoesValidasDesde:expected},data:{senha:senhaHash,sessoesValidasDesde:next}})
   if(count!==1)throw new ConflictError('Este link já foi usado ou não vale mais')
   return tx.usuario.findUniqueOrThrow({where:{id:usuarioId},select:this.teamSelect})
  })
 }
 async activeIdentity(ctx:TenantRequestContext){
  const user=await db.usuario.findUnique({
   where:{id:ctx.userId,salonId:ctx.salonId},
   select:{id:true,salonId:true,profissionalId:true,papel:true,profissional:{select:{salonId:true,ativo:true}}},
  })
  if(!user)return null
  return {
   userId:user.id,
   salonId:user.salonId,
   papel:user.papel,
   profissionalId:user.profissionalId??null,
   professionalSalonId:user.profissional?.salonId??null,
   professionalActive:user.profissional?.ativo??null,
  }
 }
 salon(salonId:string){return db.salon.findUnique({where:{id:salonId}})}
 userByEmail(email:string){return db.usuario.findUnique({where:{email:normalizeEmail(email)},include:{profissional:true}})}
 register(input:{nome:string;email:string;senhaHash:string;nomeSalao:string;slug:string}){
  const email=normalizeEmail(input.email)
  return this.registrationUnitOfWork().run(async tx=>{
   if(await tx.emailTaken(email))throw new ConflictError('Email ja cadastrado')
   if(await tx.slugTaken(input.slug))throw new ConflictError('Link ja esta em uso, escolha outro')
   const salao=await tx.insertSalon(input.nomeSalao,input.slug)
   const usuario=await tx.insertManager(salao.id,{email,nome:input.nome,senhaHash:input.senhaHash})
   return {salao,usuario}
  })
 }
 async registerInvite(salonId:string,profissionalId:string,expiraEm:Date){
  await withSerializableTx(db,async tx=>{await tx.profissional.update({where:{id:profissionalId,salonId,ativo:true},data:{conviteExpiraEm:expiraEm}})})
 }
 async inviteDetails(salonId:string,profissionalId:string,convidadoPorId?:string){
  const p=await db.profissional.findFirst({where:{id:profissionalId,salonId,ativo:true},select:{whatsapp:true}})
  if(!p)throw new NotFoundError('Profissional não encontrada')
  const autor=convidadoPorId?await db.usuario.findFirst({where:{id:convidadoPorId,salonId},select:{nome:true}}):null
  return {whatsapp:p.whatsapp,convidadoPor:autor}
 }
 inviteIssuerCutoff(salonId: string, issuerId?: string) {
  return db.usuario.findFirst({
   where: {
    salonId, papel: 'gestor', profissionalId: null,
    ...(issuerId ? { id: issuerId } : { sessoesValidasDesde: { not: null } }),
   },
   orderBy: { sessoesValidasDesde: 'desc' },
   select: { sessoesValidasDesde: true },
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
  const ctx:TenantRequestContext={salonId,userId:`accept:${profissionalId}`,role:'profissional',profissionalId}
  return this.identityUnitOfWork(ctx).run(async tx=>{
   const professional=await tx.activeProfessional(profissionalId)
   if(!professional||professional.ativo===false)throw new ForbiddenError('Profissional inativa ou nao encontrada')
   if(await tx.emailTaken(normalizedEmail))throw new ConflictError('Email ja cadastrado')
   if(await tx.professionalHasUser(profissionalId))throw new ConflictError('Este profissional ja tem acesso ao sistema')
   return tx.insertProfessionalUser({profissionalId,nome:professional.nome,email:normalizedEmail,senhaHash:passwordHash})
  })
 }
 async me(ctx:TenantRequestContext){
  const user=await db.usuario.findUnique({where:{id:ctx.userId,salonId:ctx.salonId},include:{profissional:true}})
  if(!user)throw new NotFoundError('Usuario nao encontrado')
  const profissionalId=user.profissionalId??null
  const papel=user.papel as IdentityRole
  if (!['gestor','profissional','recepcionista'].includes(papel) || (papel === 'profissional') !== Boolean(profissionalId)) throw new ForbiddenError('Papel ou vínculo inválido')
  if(papel!==ctx.role||profissionalId!==ctx.profissionalId)throw new ForbiddenError('Sessao nao corresponde ao usuario atual')
  const profissional=user.profissional
  if(profissionalId&&(!profissional||profissional.id!==profissionalId||profissional.salonId!==ctx.salonId||!profissional.ativo))throw new ForbiddenError('Profissional inativa ou de outro salão')
  const salao=await db.salon.findUnique({where:{id:ctx.salonId},select:{nome:true,slug:true}})
  if(!salao)throw new NotFoundError('Salao nao encontrado')
  return {id:user.id,salonId:user.salonId,nome:user.nome,email:user.email,papel,profissionalId,profissional:profissionalId?profissional:null,salao}
 }
 async config(ctx:TenantRequestContext,input?:SalonConfigInput){
  if(!input){const s=await db.salon.findUnique({where:{id:ctx.salonId}});if(!s)throw new NotFoundError('Salao nao encontrado');return {id:s.id,nome:s.nome,slug:s.slug,tema:s.tema,horaAbertura:s.horaAbertura,horaFechamento:s.horaFechamento,cicloRetornoPadraoDias:s.cicloRetornoPadraoDias,cooldownPromoDias:s.cooldownPromoDias,reativacaoAuto:s.reativacaoAuto,webhookUrl:s.webhookUrl,webhookConfigurado:!!s.webhookSecret}}
  return this.identityUnitOfWork(ctx).run(async tx=>{
   const s=await tx.salon();if(!s)throw new NotFoundError('Salao nao encontrado')
   const data=normalizeSalonChanges(s,input)
   if(data.slug!==undefined&&await tx.slugTakenByOtherSalon(data.slug))throw new ConflictError('slug ja em uso')
   return tx.updateSalon(data)
  })
 }
 async onboarding(ctx:TenantRequestContext){const salonId=ctx.salonId
  const [profissionais,servicos,reguas,salon,horarios,activeServices]=await Promise.all([
   db.profissional.count({where:{salonId,ativo:true}}),db.servico.count({where:{salonId,ativo:true}}),
   db.reguaServico.count({where:{salonId,servico:{salonId,ativo:true},regua:{salonId}}}),
   db.salon.findUnique({where:{id:salonId},select:{timeZone:true}}),
   db.horarioFuncionamento.findMany({where:{salonId},select:{abreMin:true,fechaMin:true}}),
   db.servico.findMany({where:{salonId,ativo:true},select:{id:true,nome:true,reguas:{where:{OR:[{salonId},{salonId:null}]},select:{id:true}},reguasCompartilhadas:{where:{salonId,regua:{salonId}},select:{reguaId:true}},profissionaisHabilitados:{where:{salonId,profissional:{salonId,ativo:true}},select:{profissional:{select:{tipoVinculo:true,geraFinanceiro:true}}}}}}),
  ])
  if(!salon)throw new NotFoundError('Salao nao encontrado')
  let fusoValido=false
  try { if(salon.timeZone) { toIanaTimeZone(salon.timeZone); fusoValido=true } } catch { /* Fuso inválido permanece pendente. */ }
  const expedienteValido=horarios.some(h=>h.abreMin!==null&&h.fechaMin!==null&&Number.isInteger(h.abreMin)&&Number.isInteger(h.fechaMin)&&h.abreMin>=0&&h.fechaMin<=1440&&h.abreMin<h.fechaMin)
  const pendencias: OnboardingResult['pendencias'] = fusoValido ? [] : [{code:'TIME_ZONE',action:'configuration'}]
  if(!expedienteValido)pendencias.push({code:'SCHEDULE',action:'configuration'})
  if(!profissionais)pendencias.push({code:'ACTIVE_PROFESSIONAL',action:'professionals'})
  if(!servicos)pendencias.push({code:'ACTIVE_SERVICE',action:'services'})
  let caminho=false
  for(const servico of activeServices){
   const regra=servico.reguas.length>0||servico.reguasCompartilhadas.length>0
   const habilitadas=servico.profissionaisHabilitados
   const valido=habilitadas.some(({profissional:p})=>p.tipoVinculo==='sublocada' || p.geraFinanceiro&&regra)
   if(valido)caminho=true
   else pendencias.push({code:habilitadas.length?'APPLICABLE_COMMISSION_RULE':'SERVICE_PROFESSIONAL',entityId:servico.id,entityName:servico.nome,action:habilitadas.length?'rules':'professionals'})
  }
  return {completo:caminho&&fusoValido&&expedienteValido,profissionais,servicos,reguas,pendencias}
 }
}
