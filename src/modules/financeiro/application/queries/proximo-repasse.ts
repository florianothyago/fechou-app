import { civilDateTimeToInstant, instantToCivilDateTime, toCivilDateTime, toIanaTimeZone, toInstant } from '@/shared/civil-time'
import { ValidationError } from '@/shared/errors/domain-errors'
export function proximoVencimentoRepasse(regra:{frequencia:string;diaSemana?:number|null;hora?:string|null;diasMes?:number[]},timeZone:string|null,now=new Date()){
 const zone=toIanaTimeZone(timeZone??'UTC'),local=instantToCivilDateTime(toInstant(now),zone),hora=regra.hora??'18:00'
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) throw new ValidationError('Hora de repasse inválida')
 if(regra.frequencia==='semanal'&&regra.diaSemana==null) return null
 if(!['diaria','semanal','quinzenal','mensal'].includes(regra.frequencia)) throw new ValidationError('Frequência de repasse inválida')
 const start=new Date(local.slice(0,10)+'T00:00:00Z')
 for(let i=0;i<370;i++){
  const d=new Date(start.getTime()+i*86400000),dia=d.getUTCDate(),ultimo=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()
  const days=regra.diasMes?.length?regra.diasMes:regra.frequencia==='quinzenal'?[1,16]:[1]
  const due=regra.frequencia==='diaria'||regra.frequencia==='semanal'&&d.getUTCDay()===regra.diaSemana||['quinzenal','mensal'].includes(regra.frequencia)&&days.some(n=>Math.min(n,ultimo)===dia)
  if(!due) continue
  const quando=d.toISOString().slice(0,10)+'T'+hora
  try {if(civilDateTimeToInstant(toCivilDateTime(quando),zone).getTime()>=now.getTime()) return {quando,regra:regra.frequencia}} catch {continue}
 }
 return null
}
