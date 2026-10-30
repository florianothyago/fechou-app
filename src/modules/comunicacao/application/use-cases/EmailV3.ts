import { evaluateEligibility } from './ComunicacaoUseCases'
import { hookValidity } from '../../domain/MessagePolicy'
import type { EligibilitySnapshot } from '../ports/ComunicacaoTx'
import { ValidationError } from '@/shared/errors/domain-errors'
export interface EmailGateway {send(input:{to:string;subject:string;text:string;key:string}):Promise<{ok:boolean;id?:string;error?:string}>}
export function prepararEmail(input:{texto:string;tipo:string;unsubscribeUrl:string|null}){
 if(['CONFIRMACAO','LEMBRETE','ALTERACAO','POS_ATENDIMENTO','RECIBO'].includes(input.tipo))return input.texto
 if(!input.unsubscribeUrl)throw new ValidationError('Link de descadastro obrigatório')
 return `${input.texto}\n\nPara deixar de receber mensagens: ${input.unsubscribeUrl}`
}
export class ProcessarEmail{
 constructor(private readonly gateway:EmailGateway){}
 async execute(input:{id:string;salonId:string;clienteId:string;email:string|null;nomeSalao:string;texto:string;tipo:string;optOut:boolean;unsubscribeUrl:string|null;key:string}){
  if(!input.email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email))return {status:'BLOQUEADO_REGRA' as const,motivo:'SEM_EMAIL'}
  const transactional=['CONFIRMACAO','LEMBRETE','ALTERACAO','POS_ATENDIMENTO','RECIBO'].includes(input.tipo)
  if(!transactional&&input.optOut)return {status:'BLOQUEADO_REGRA' as const,motivo:'OPT_OUT'}
  const text=prepararEmail({texto:input.texto,tipo:input.tipo,unsubscribeUrl:input.unsubscribeUrl})
  const result=await this.gateway.send({to:input.email,subject:`Mensagem de ${input.nomeSalao}`,text,key:input.key})
  return result.ok&&result.id?{status:'ENVIADO' as const,provedorMensagemId:result.id}:{status:'FALHOU' as const,motivo:result.error??'ERRO_PROVEDOR'}
 }
}
export type EmailStatus='ENTREGUE'|'FALHOU'
export function transicaoEmail(atual:string,evento:string):EmailStatus|null{
 if(atual==='ENTREGUE'||atual==='FALHOU')return null
 if(evento==='email.delivered')return 'ENTREGUE'
 if(['email.bounced','email.complained','email.failed'].includes(evento))return 'FALHOU'
 return null
}

export type EmailPendente={id:string;salonId:string;clienteId:string;email:string|null;nomeSalao:string;texto:string;tipo:string;optOut:boolean;key:string;owner:string;unsubscribeUrl:string|null;motivoBloqueio:string|null;eligibilidade?:EligibilitySnapshot|null;fonte?:{tipo:string;payload:Record<string,unknown>;appointment:{status:string;dataHora:Date};ocorridoEm:Date;timeZone:string|null}|null}
export interface EmailOutboxPort{claim(salonId:string,owner:string,now:Date):Promise<EmailPendente|null>;finalizar(mensagem:EmailPendente,result:{status:string;motivo?:string;provedorMensagemId?:string},now:Date):Promise<boolean>}
export class EmailOutbox{
 constructor(private readonly repo:EmailOutboxPort,private readonly gateway:EmailGateway,private readonly clock=()=>new Date()){}
 async processar(salonId:string,owner:string){
  const m=await this.repo.claim(salonId,owner,this.clock());if(!m)return {processada:false}
  const reason=m.motivoBloqueio??(m.fonte?hookValidity(m.fonte.tipo,m.fonte.payload,m.fonte.appointment,m.fonte.ocorridoEm,this.clock(),m.fonte.timeZone):null)??(m.eligibilidade?evaluateEligibility(m.eligibilidade,m.tipo,this.clock(),'EMAIL'):null)
  const isTransactional=['CONFIRMACAO','LEMBRETE','ALTERACAO','POS_ATENDIMENTO','RECIBO'].includes(m.tipo)
  const finalReason=reason??(!isTransactional&&!m.unsubscribeUrl?'DESCADASTRO_NAO_CONFIGURADO':null)
  let result:{status:string;motivo?:string;provedorMensagemId?:string}
  try{result=finalReason?{status:'BLOQUEADO_REGRA',motivo:finalReason}:await new ProcessarEmail(this.gateway).execute(m)}catch{result={status:'FALHOU',motivo:'RESEND_RESULTADO_INCERTO'}}
  const atualizada=await this.repo.finalizar(m,result,this.clock())
  return {processada:atualizada,status:atualizada?result.status:'LEASE_PERDIDO'}
 }
}
