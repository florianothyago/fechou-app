import { z } from 'zod'
import { DomainError, UnauthorizedError, ValidationError } from '@/shared/errors/domain-errors'
import type { IUnitOfWork } from '@/shared/application/ports/IUnitOfWork'

const cuidado=z.object({tipo:z.enum(['alergia','gestacao','quimica','sensibilidade','livre']),texto:z.string().trim().min(1).max(1000)}).strict()
const perfil=z.object({aniversario:z.object({dia:z.number().int().min(1).max(31),mes:z.number().int().min(1).max(12)}).strict().nullable().optional(),email:z.string().trim().email().max(254).nullable().optional(),cuidados:z.array(cuidado).max(20).optional(),consentimentoCuidados:z.literal(true).optional()}).strict()
export function validarPerfilPublico(input:unknown) {
 const raw=input as {cuidados?:unknown;consentimentoCuidados?:unknown}|null
 if(raw?.cuidados!==undefined && raw.consentimentoCuidados!==true) throw new ValidationError('Consentimento obrigatório','CONSENTIMENTO_OBRIGATORIO')
 const parsed=perfil.safeParse(input)
 if(!parsed.success) throw new ValidationError('Perfil inválido')
 const a=parsed.data.aniversario
 if(a && new Date(Date.UTC(2000,a.mes-1,a.dia)).getUTCMonth()!==a.mes-1) throw new ValidationError('Aniversário inválido')
 return parsed.data
}
export type PerfilPublico=ReturnType<typeof validarPerfilPublico>
export interface VerificacaoTx {
 ultima(salonId:string,telefone:string):Promise<{id:string;codigoHash:string;expiraEm:Date;tentativas:number;consumidoEm:Date|null}|null>
 tentar(id:string,consumido:Date|null):Promise<void>
 cliente(salonId:string,telefone:string):Promise<{id:string;nome:string}|null>
}
export class VerificarTelefoneUseCase {
 constructor(private readonly repo:IUnitOfWork<VerificacaoTx>,private readonly tokens:{hash(code:string,salonId:string,telefone:string):string;grant(salonId:string,clienteId:string):Promise<string>},private readonly clock=()=>new Date()){}
 async execute(salonId:string,telefone:string,codigo:string) {
  const outcome=await this.repo.run(async tx=>{
   const v=await tx.ultima(salonId,telefone),now=this.clock()
   if(!v || v.consumidoEm || v.expiraEm<=now) return {erro:401} as const
   if(v.tentativas>=5) return {erro:429} as const
   const valido=/^\d{6}$/.test(codigo) && v.codigoHash===this.tokens.hash(codigo,salonId,telefone)
   await tx.tentar(v.id,valido?now:null)
   if(!valido) return {erro:401} as const
   const cliente=await tx.cliente(salonId,telefone)
   return cliente ? {cliente} : {erro:401} as const
  })
  if('erro' in outcome) {if(outcome.erro===429) throw new DomainError('Limite de tentativas','RATE_LIMITED',429); throw new UnauthorizedError('Código inválido ou expirado')}
  return {grant:await this.tokens.grant(salonId,outcome.cliente.id),cliente:{nome:outcome.cliente.nome}}
 }
}
import { ForbiddenError } from '@/shared/errors/domain-errors'
import type { PerfilRepository, PerfilTokens } from './ports/PerfilPublico'
export function telefonePublico(input:unknown) {
 if(typeof input!=='string') throw new ValidationError('Telefone inválido')
 const phone=input.replace(/\D/g,'')
 if(!/^\d{10,13}$/.test(phone)) throw new ValidationError('Telefone inválido')
 return phone
}
export class PerfilPublicoUseCases {
 constructor(private readonly repo:PerfilRepository,private readonly tokens:PerfilTokens,private readonly clock=()=>new Date()){}
 async iniciar(salonId:string,input:unknown){
  const telefone=telefonePublico(input),codigo=this.tokens.codigo(),now=this.clock(),expiraEm=new Date(now.getTime()+600000)
  await this.repo.run(async tx=>{
   if(await tx.recentes(salonId,telefone,new Date(now.getTime()-600000))>=3) throw new DomainError('Aguarde antes de pedir outro código','RATE_LIMITED',429)
   await tx.invalidar(salonId,telefone,now)
   const id=await tx.criarVerificacao(salonId,telefone,this.tokens.hash(codigo,salonId,telefone),expiraEm),cliente=await tx.cliente(salonId,telefone)
   if(cliente) await tx.prepararCodigo(salonId,cliente.id,telefone,codigo,id)
  })
  return {enviado:true as const,expiraEm:expiraEm.toISOString()}
 }
 async confirmar(salonId:string,telefone:unknown,codigo:unknown){
  if(typeof codigo!=='string') throw new ValidationError('Código obrigatório')
  return new VerificarTelefoneUseCase(this.repo,this.tokens,this.clock).execute(salonId,telefonePublico(telefone),codigo)
 }
 async completar(salonId:string,token:string,input:unknown){
  const identity=await this.tokens.identity(token)
  if(identity.salonId!==salonId) throw new ForbiddenError()
  const perfil=validarPerfilPublico(input)
  await this.repo.run(tx=>tx.salvarPerfil(identity,perfil,this.clock()))
  return {ok:true}
 }
 async criarLink(salonId:string,clienteId:string,agendamentoId:string){
  const token=await this.tokens.personalToken(salonId,clienteId)
  await this.repo.run(tx=>tx.criarLink({salonId,clienteId},agendamentoId,this.tokens.hashLink(token),new Date(this.clock().getTime()+30*86400000)))
  return token
 }
 async resolverLink(token:string){
  let identity
  try {identity=await this.tokens.personalIdentity(token)}catch{throw new DomainError('Link expirado','LINK_EXPIRADO',410)}
  return this.repo.run(async tx=>{
   const link=await tx.link(this.tokens.hashLink(token),identity,this.clock()),a=link?.agendamento
   if(!link||!a||a.clienteId!==identity.clienteId||a.salonId!==identity.salonId||!a.servicoAtivo||a.servicoSalonId!==identity.salonId) throw new DomainError('Link expirado','LINK_EXPIRADO',410)
   await tx.usarLink(link.id,this.clock())
   return {salaoSlug:link.slug,servicoId:a.servicoId,adicionais:a.adicionais,profissionalId:a.profissionalId,cliente:{nome:link.nome},grant:await this.tokens.grant(identity.salonId,identity.clienteId)}
  })
 }
}
