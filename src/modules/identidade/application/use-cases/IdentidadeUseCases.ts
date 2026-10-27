import { ForbiddenError,NotFoundError,UnauthorizedError,ValidationError } from '@/shared/errors/domain-errors'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { requireRole } from '@/shared/http/tenant-context'
import { assertActiveIdentity, validatePassword,validateSlug } from '../../domain/IdentityPolicy'
import type { ActiveIdentitySnapshot } from '../../domain/IdentityPolicy'
import type { IIdentidadeRepository,IIdentityCrypto,IdentityInput,SalonConfigInput } from '../ports/IIdentidadeRepository'
import type { MeResult } from '../ports/IdentidadeResults'
export class IdentidadeUseCases{
 constructor(private readonly repo:IIdentidadeRepository,private readonly crypto:IIdentityCrypto){}
 private async session(user:{id:string;salonId:string;email:string;profissionalId:string|null}){return this.crypto.signSession({userId:user.id,salonId:user.salonId,email:user.email,role:user.profissionalId?'profissional':'gestor',profissionalId:user.profissionalId??null})}
 async login(input:IdentityInput){
  if(!input.email||!input.senha)throw new ValidationError('Email e senha obrigatorios')
  const user=await this.repo.userByEmail(input.email)
  if(!user||!await this.crypto.verify(input.senha,user.senha))throw new UnauthorizedError('Email ou senha incorretos')
  if(user.profissionalId&&(!user.profissional?.ativo||user.profissional.salonId!==user.salonId))throw new ForbiddenError('Profissional inativa ou de outro salão')
  return {body:{ok:true,nome:user.nome,papel:user.profissionalId?'profissional':'gestor'},sessionToken:await this.session(user)}
 }
 async register(input:IdentityInput){
  if(!input.nome||!input.email||!input.senha||!input.nomeSalao||!input.slug)throw new ValidationError('Todos os campos sao obrigatorios')
  validatePassword(input.senha);validateSlug(input.slug)
  const {usuario,salao}=await this.repo.register({nome:input.nome,email:input.email,nomeSalao:input.nomeSalao,slug:input.slug,senhaHash:await this.crypto.hash(input.senha)})
  return {body:{ok:true,nome:usuario.nome,slug:salao.slug},sessionToken:await this.session(usuario)}
 }
 async invite(ctx:TenantRequestContext,input:IdentityInput){
  requireRole(ctx,['gestor'])
  if(!input.profissionalId||!input.email)throw new ValidationError('profissionalId e email sao obrigatorios')
  await this.repo.inviteTarget(ctx.salonId,input.profissionalId,input.email)
  const token=await this.crypto.signInvite({salonId:ctx.salonId,profissionalId:input.profissionalId,email:input.email})
  return {ok:true,token,conviteUrl:`/aceitar-convite?token=${token}`,email:input.email,profissionalId:input.profissionalId}
 }
 async access(ctx:TenantRequestContext,input:IdentityInput){
  requireRole(ctx,['gestor']);if(!input.profissionalId||!input.email)throw new ValidationError('Profissional, email e senha obrigatorios');if(!input.senha)return this.invite(ctx,input)
  validatePassword(input.senha);await this.repo.inviteTarget(ctx.salonId,input.profissionalId,input.email)
  const user=await this.repo.accept(ctx.salonId,input.profissionalId,input.email,await this.crypto.hash(input.senha))
  return {ok:true,id:user.id,email:user.email,nome:user.nome}
 }
 async previewInvite(token:string){
  const payload=await this.crypto.verifyInvite(token)
  if(!payload)throw new ValidationError('Token invalido ou expirado')
  const target=await this.repo.inviteTarget(payload.salonId,payload.profissionalId,payload.email)
  const salon=target.salon??await this.repo.salon(payload.salonId);if(!salon)throw new NotFoundError('Salao nao encontrado')
  return {ok:true,email:payload.email,profissionalId:payload.profissionalId,profissionalNome:target.nome,salonNome:salon.nome}
 }
 async acceptInvite(input:IdentityInput){
  if(!input.token||!input.senha)throw new ValidationError('Token e senha sao obrigatorios')
  validatePassword(input.senha);const payload=await this.crypto.verifyInvite(input.token)
  if(!payload)throw new ValidationError('Token invalido ou expirado')
  const user=await this.repo.accept(payload.salonId,payload.profissionalId,payload.email,await this.crypto.hash(input.senha))
  return {body:{ok:true,redirect:'/profissional',usuario:{id:user.id,email:user.email,nome:user.nome,role:'profissional'}},sessionToken:await this.session(user)}
 }
 me(ctx:TenantRequestContext):Promise<MeResult>{return this.repo.me(ctx)}
 async authorizeActiveSession(ctx:TenantRequestContext):Promise<void>{
  const snapshot:ActiveIdentitySnapshot|null=await this.repo.activeIdentity(ctx)
  assertActiveIdentity(ctx,snapshot)
 }
 config(ctx:TenantRequestContext,input?:SalonConfigInput){requireRole(ctx,['gestor']);return this.repo.config(ctx,input)}
 onboarding(ctx:TenantRequestContext){requireRole(ctx,['gestor']);return this.repo.onboarding(ctx)}
}
