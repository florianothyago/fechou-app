import { civilDateTimeToInstant, toCivilDate, toCivilDateTime, toIanaTimeZone } from '@/shared/civil-time'

type Horario = { abreMin: number | null; fechaMin: number | null }
type DiaInput = {
 data: string; hoje: string; agora: string; timeZone?: string | null; agoraInstant?: Date; janelaDias: number; antecedenciaMin: number
 funcionamento: Horario | null; feriado: (Horario & { fechado: boolean }) | null; duracaoMin: number
 profissionais: { id: string; escala: (Horario & { diaSemana: number })[] }[]
 agendamentos: { profissionalId: string; inicioMin: number; duracaoMin: number }[]
}
export function calcularDiaDisponivel(input: DiaInput) {
 const data=toCivilDate(input.data), hoje=toCivilDate(input.hoje)
 const date=new Date(`${data}T00:00:00Z`), current=new Date(`${hoje}T00:00:00Z`)
 const delta=(date.getTime()-current.getTime())/86400000
 const horas = input.feriado ? input.feriado.fechado ? null : input.feriado : input.funcionamento
 if (!horas || horas.abreMin === null || horas.fechaMin === null) return {nivel:'fechado' as const,horarios:[] as {inicio:string;profissionalId:string}[]}
 const horarios: {inicio:string;profissionalId:string}[]=[]
 if (delta >= 0 && delta <= input.janelaDias) for (const p of input.profissionais) {
  const escala=p.escala.length ? p.escala.find(x=>x.diaSemana===date.getUTCDay()) : horas
  if (!escala || escala.abreMin === null || escala.fechaMin === null) continue
  const abre=Math.max(horas.abreMin,escala.abreMin), fecha=Math.min(horas.fechaMin,escala.fechaMin)
  for(let min=abre;min+input.duracaoMin<=fecha;min+=30) {
   const inicio=`${data}T${String(Math.floor(min/60)).padStart(2,'0')}:${String(min%60).padStart(2,'0')}`
   let diff:number
   try {
    diff = input.timeZone && input.agoraInstant
     ? (civilDateTimeToInstant(toCivilDateTime(inicio),toIanaTimeZone(input.timeZone)).getTime()-input.agoraInstant.getTime())/60000
     : (Date.parse(`${inicio}:00Z`)-Date.parse(`${input.agora.slice(0,16)}:00Z`))/60000
   } catch { continue }
   if(diff < input.antecedenciaMin) continue
   if(input.agendamentos.some(a=>a.profissionalId===p.id && min<a.inicioMin+a.duracaoMin && a.inicioMin<min+input.duracaoMin)) continue
   horarios.push({inicio,profissionalId:p.id})
  }
 }
 horarios.sort((a,b)=>a.inicio.localeCompare(b.inicio) || a.profissionalId.localeCompare(b.profissionalId))
 const n=new Set(horarios.map(h=>h.inicio)).size
 return {nivel:n===0?'lotado' as const:n<=3?'pouco' as const:'livre' as const,horarios}
}
