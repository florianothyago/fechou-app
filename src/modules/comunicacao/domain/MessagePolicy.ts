import { civilDateTimeToInstant,toCivilDateTime,toIanaTimeZone } from '@/shared/civil-time'
import { communicationCivil } from './CommunicationTime'
import { z } from 'zod'

export const operationalTypes=['CONFIRMACAO','LEMBRETE','ALTERACAO','POS_ATENDIMENTO','LISTA_ESPERA','RECIBO'] as const
export function normalizeWhatsApp(phone:string):string|null{
 const d=phone.replace(/\D/g,''),national=d.startsWith('55')&&d.length>=12?d.slice(2):d
 return /^[1-9][0-9][2-9][0-9]{7,8}$/.test(national)?'55'+national:null
}
export function whatsAppLink(phone:string,text:string){const n=normalizeWhatsApp(phone);return n?`https://wa.me/${n}?text=${encodeURIComponent(text)}`:''}
export function messageEligibility(input:{tipo:string;telefone:string;ativo:boolean;optOut:boolean;futuro:boolean;lastPromo:Date|null;now:Date;cooldownDias:number;retentionEligible?:boolean;canal?:string;email?:string|null}){
 if(input.canal==='EMAIL'){if(!input.email||!z.string().email().safeParse(input.email).success)return 'SEM_EMAIL'}else if(!normalizeWhatsApp(input.telefone))return 'SEM_TELEFONE'
 if((operationalTypes as readonly string[]).includes(input.tipo))return null
 if(!input.ativo)return 'INATIVA'
 if(input.optOut)return 'OPT_OUT'
 if(['PROMOCAO','REATIVACAO','ANIVERSARIO'].includes(input.tipo)){
  if(['PROMOCAO','REATIVACAO'].includes(input.tipo)&&input.futuro)return 'AGENDAMENTO_FUTURO_ATIVO'
  if(input.lastPromo&&Math.floor((Date.UTC(input.now.getUTCFullYear(),input.now.getUTCMonth(),input.now.getUTCDate())-Date.UTC(input.lastPromo.getUTCFullYear(),input.lastPromo.getUTCMonth(),input.lastPromo.getUTCDate()))/86400000)<input.cooldownDias)return 'COOLDOWN_RECENTE'
  if(input.tipo==='REATIVACAO'&&input.retentionEligible===false)return 'DENTRO_DO_CICLO'
 }
 return null
}
export function hookValidity(type:string,payload:Record<string,unknown>,appointment:{status:string;dataHora:Date},occurredAt:Date,now:Date,timeZone?:string|null):string|null{
 let appointmentInstant=appointment.dataHora
 try{if(timeZone)appointmentInstant=civilDateTimeToInstant(toCivilDateTime(appointment.dataHora.toISOString().slice(0,19)),toIanaTimeZone(timeZone))}catch{return 'DATA_CIVIL_INVALIDA'}
 const active=['agendado','confirmado','em_andamento','em_atendimento'].includes(appointment.status)
 if(type==='atendimento.concluido')return appointment.status==='finalizado'&&communicationCivil(occurredAt,timeZone).toISOString().slice(0,10)===communicationCivil(now,timeZone).toISOString().slice(0,10)?null:'POS_ATENDIMENTO_HISTORICO'
 if(type==='agendamento.alterado'&&payload.motivo==='cancelado')return appointment.status==='cancelado'&&appointmentInstant>now?null:'CANCELAMENTO_HISTORICO_OU_SUPERADO'
 if(!active||appointmentInstant<=now)return 'AGENDAMENTO_HISTORICO_OU_INATIVO'
 const snapshot=payload.novaDataHoraIso??payload.dataHoraIso
 if(snapshot&&snapshot!==appointment.dataHora.toISOString())return 'EVENTO_SUPERADO'
 if(type==='agendamento.lembrete'&&appointmentInstant.getTime()-now.getTime()>86400000)return 'FORA_DA_JANELA_LEMBRETE'
 return null
}
export function renderHook(tipo:string,input:{cliente:string;servico:string;data:Date;salon:string;link?:string}){
 const date=input.data.toLocaleString('pt-BR',{timeZone:'UTC',dateStyle:'short',timeStyle:'short'})
 const prefix:Record<string,string>={CONFIRMACAO:'Agendamento confirmado',LEMBRETE:'Lembrete do seu agendamento',ALTERACAO:'Seu agendamento foi atualizado',POS_ATENDIMENTO:'Obrigada pela visita'}
 return `${prefix[tipo]??'Mensagem'}: ${input.cliente}, ${input.servico} em ${date}, ${input.salon}.${input.link?' '+input.link:''}`
}

export const preparedCommunicationSchema = z.object({
  campanhaId: z.string().nullable(),
  links: z.array(
    z.object({
      id: z.string(),
      clienteId: z.string(),
      nome: z.string(),
      waMeUrl: z.string(),
      status: z.string(),
      motivoStatus: z.string().nullable(),
    }),
  ),
  bloqueados: z.number(),
})

export const remindersResultSchema = z.object({
  emitidos: z.number(),
})

export const preparedCommunicationCodec = {
  encode(result: z.infer<typeof preparedCommunicationSchema>) {
    return preparedCommunicationSchema.parse(result)
  },
  decode(stored: unknown) {
    return preparedCommunicationSchema.parse(stored)
  },
}

export const remindersReceiptCodec = {
  encode(result: z.infer<typeof remindersResultSchema>) {
    return remindersResultSchema.parse(result)
  },
  decode(stored: unknown) {
    return remindersResultSchema.parse(stored)
  },
}
