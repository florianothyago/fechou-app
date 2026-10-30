import { civilDateTimeToInstant, toCivilDateTime, toIanaTimeZone } from '@/shared/civil-time'
import { ConflictError, ValidationError } from '@/shared/errors/domain-errors'
import { civilAgora } from './balcao'
type Horas={abreMin:number|null;fechaMin:number|null}
export type RegrasReservaV3={ausente?:boolean;timeZone:string|null;janelaReservaDias:number;antecedenciaReservaMin:number;limiteCancelamentoLinkMin:number;funcionamento:Horas|null;feriado:(Horas&{fechado:boolean})|null;escala:ReadonlyArray<Horas&{diaSemana:number}>}
export function instanteReserva(civil:string,timeZone:string|null) {return timeZone?civilDateTimeToInstant(toCivilDateTime(civil.slice(0,16)),toIanaTimeZone(timeZone)):new Date(`${civil.slice(0,16)}:00Z`)}
export function validarPrazoLink(civil:string,rules:Pick<RegrasReservaV3,'timeZone'|'limiteCancelamentoLinkMin'>,now:Date) {
 if(instanteReserva(civil,rules.timeZone).getTime()-now.getTime()<rules.limiteCancelamentoLinkMin*60000) throw new ConflictError('Prazo para alterar pelo link encerrado','FORA_DO_PRAZO_LINK')
}
export function validarSlotV3(civil:string,duracao:number,rules:RegrasReservaV3,now:Date,publico:boolean) {
 const data=civil.slice(0,10),weekday=new Date(`${data}T00:00:00Z`).getUTCDay()
 const horas=rules.feriado ? rules.feriado.fechado?null:rules.feriado : rules.funcionamento
 const escala=rules.escala.length?rules.escala.find(x=>x.diaSemana===weekday):horas
 const inicio=Number(civil.slice(11,13))*60+Number(civil.slice(14,16))
 if(rules.ausente||!horas||!escala||horas.abreMin===null||horas.fechaMin===null||escala.abreMin===null||escala.fechaMin===null||inicio<Math.max(horas.abreMin,escala.abreMin)||inicio+duracao>Math.min(horas.fechaMin,escala.fechaMin)) throw new ValidationError('Horário fora da escala')
 if(publico){
  const hoje=civilAgora(now,rules.timeZone).slice(0,10),delta=(Date.parse(`${data}T00:00:00Z`)-Date.parse(`${hoje}T00:00:00Z`))/86400000
  if(delta<0||delta>rules.janelaReservaDias||instanteReserva(civil,rules.timeZone).getTime()-now.getTime()<rules.antecedenciaReservaMin*60000) throw new ValidationError('Horário fora da janela ou antecedência do link')
 }
}
