import { ValidationError } from '@/shared/errors/domain-errors'
import { validateHours } from '../domain/IdentityPolicy'
type Dia = { diaSemana:number; abreMin:number|null; fechaMin:number|null }
export function validarEscala(input:unknown):Dia[] {
 if(!input || typeof input !== 'object' || Array.isArray(input) || !Array.isArray((input as {dias?:unknown}).dias) || Object.keys(input).some(k=>k!=='dias')) throw new ValidationError('Escala inválida')
 const dias=(input as {dias:unknown[]}).dias, vistos=new Set<number>(), result:Dia[]=[]
 for(const value of dias) {
  if(!value || typeof value !== 'object' || Array.isArray(value)) throw new ValidationError('Dia inválido')
  const x=value as Record<string,unknown>
  if(Object.keys(x).some(k=>!['diaSemana','abreMin','fechaMin'].includes(k)) || !Number.isInteger(x.diaSemana) || (x.diaSemana as number)<0 || (x.diaSemana as number)>6 || vistos.has(x.diaSemana as number) || !('abreMin' in x) || !('fechaMin' in x)) throw new ValidationError('Dia inválido')
  if((x.abreMin===null)!==(x.fechaMin===null)) throw new ValidationError('Horário incompleto')
  if(x.abreMin!==null) validateHours(x.abreMin as number,x.fechaMin as number)
  vistos.add(x.diaSemana as number); result.push({diaSemana:x.diaSemana as number,abreMin:x.abreMin as number|null,fechaMin:x.fechaMin as number|null})
 }
 return result.sort((a,b)=>a.diaSemana-b.diaSemana)
}
export function validarEscalaNoSalao(dias:Dia[],horarios:Dia[],salon:{horaAbertura:number;horaFechamento:number}) {
 for(const d of dias) {
  if(d.abreMin===null) continue
  const h=horarios.length?horarios.find(h=>h.diaSemana===d.diaSemana):{abreMin:salon.horaAbertura,fechaMin:salon.horaFechamento}
  if(!h||h.abreMin===null||h.fechaMin===null||d.abreMin<h.abreMin||d.fechaMin!>h.fechaMin) throw new ValidationError('Escala fora do horário do salão')
 }
}
