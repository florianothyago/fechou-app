import { instantToCivilDateTime, toInstant, toIanaTimeZone, toCivilDate } from '@/shared/civil-time'
import { ValidationError } from '@/shared/errors/domain-errors'
import { OCCUPIED_APPOINTMENT_STATUSES } from '@/lib/agenda-status'
import { duracaoTotalAgendamento } from '@/lib/agenda-duration'

type Pessoa = { id: string; nome: string }
type Atendimento = { confirmadoEm?:Date|null; observacoes?: string | null; id: string; profissionalId: string; clienteId: string; servicoId: string; dataHora: Date; status: string; chegadaEm: Date | null; iniciadoEm: Date | null; duracaoMinutos: number | null; cliente: Pessoa & { telefone?: string }; profissional: Pessoa; servico: Pessoa & { duracaoMinutos: number }; adicionais: { adicional: { duracaoMinutos: number } }[] }
export type BalcaoDados = { reservasEspera?:{id:string;inicio:string;profissionalId:string;duracaoMin:number;reservadoAte:string;rotulo:string}[]; salon: { id: string; timeZone: string | null; horaAbertura: number; horaFechamento: number }; profissionais: Pessoa[]; ausencias?:Record<string,{inicio:string;fim:string}[]>; escalas?: Record<string, {diaSemana:number; abreMin:number|null; fechaMin:number|null}[]>; horarios: { diaSemana: number; abreMin: number | null; fechaMin: number | null }[]; feriados: { data: string; fechado: boolean; abreMin: number | null; fechaMin: number | null }[]; agendamentos: Atendimento[]; faltas: Record<string, number>; primeiraVisita?: Record<string, boolean>; cuidadosTextos?:Record<string,string>; cuidadosAtivos?: Record<string, boolean> }
const diaMs = 86400000
export function validarData(value: string): string { try { return toCivilDate(value) } catch { throw new ValidationError('Data invalida; use YYYY-MM-DD') } }
export function maisDias(data: string, n: number): string { const date = new Date(`${validarData(data)}T00:00:00Z`); return new Date(date.getTime() + n * diaMs).toISOString().slice(0, 10) }
export function civilAgora(now: Date, zone: string | null): string { return zone ? instantToCivilDateTime(toInstant(now), toIanaTimeZone(zone)).slice(0, 19) : now.toISOString().slice(0, 19) }
const civil = (d: Date) => d.toISOString().slice(0, 19)
const minuto = (d: Date) => d.getUTCHours() * 60 + d.getUTCMinutes()
const emDia = (a: Atendimento, data: string) => civil(a.dataHora).slice(0, 10) === data
const civilMin = (data: string, m: number) => `${maisDias(data, Math.floor(m / 1440))}T${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:00`
function expediente(d: BalcaoDados, data: string): [number, number] | null {
 const feriado = d.feriados.find(x => x.data === data)
 if (feriado?.fechado) return null
 if (feriado && feriado.abreMin != null && feriado.fechaMin != null) return [feriado.abreMin, feriado.fechaMin]
 const horario = d.horarios.find(x => x.diaSemana === new Date(`${data}T00:00:00Z`).getUTCDay())
 if (d.horarios.length) return horario?.abreMin != null && horario.fechaMin != null ? [horario.abreMin, horario.fechaMin] : null
 return [d.salon.horaAbertura, d.salon.horaFechamento]
}
function expedienteProfissional(d: BalcaoDados, data: string, id:string): [number,number] | null {
 if(d.ausencias?.[id]?.some(a=>a.inicio<=data&&a.fim>=data)) return null
 const salao=expediente(d,data)
 if (!salao) return null
 const escalas=d.escalas?.[id] ?? []
 if (!escalas.length) return salao
 const x=escalas.find(e=>e.diaSemana===new Date(`${data}T00:00:00Z`).getUTCDay())
 if (!x || x.abreMin===null || x.fechaMin===null) return null
 const inicio=Math.max(salao[0],x.abreMin), fim=Math.min(salao[1],x.fechaMin)
 return inicio<fim ? [inicio,fim] : null
}
function ocupados(rows: Atendimento[], profissionalId: string, data: string, inicio: number, fim: number): [number, number][] {
 const intervals = rows.filter(a => a.profissionalId === profissionalId && emDia(a, data) && OCCUPIED_APPOINTMENT_STATUSES.includes(a.status)).map(a => [Math.max(inicio, minuto(a.dataHora)), Math.min(fim, minuto(a.dataHora) + duracaoTotalAgendamento(a))] as [number, number]).filter(([a,b]) => a < b).sort((a,b) => a[0]-b[0])
 const merged: [number, number][] = []
 for (const [a,b] of intervals) { const last = merged.at(-1); if (last && a <= last[1]) last[1] = Math.max(last[1], b); else merged.push([a,b]) }
 return merged
}
const ident = (a: Atendimento, d: BalcaoDados, papel:string) => ({ agendamentoId: a.id, ...(a.observacoes ? { observacoes: a.observacoes } : {}), cliente: { ...a.cliente, ...(papel==='gestor'||papel==='recepcionista'?{cuidado:d.cuidadosTextos?.[a.clienteId]??null}:{}), faltasRecentes: d.faltas[a.clienteId] ?? 0, primeiraVisita: d.primeiraVisita?.[a.id] ?? d.primeiraVisita?.[a.clienteId] ?? true, temCuidado: d.cuidadosAtivos?.[a.clienteId] ?? false }, profissional: a.profissional, servico: { id: a.servico.id, nome: a.servico.nome } })
export function montarHoje(d: BalcaoDados, data: string, now: Date, papel='gestor') {
 validarData(data)
 const agora = civilAgora(now, d.salon.timeZone), hoje = d.agendamentos.filter(a => emDia(a, data)), amanhaData = maisDias(data, 1)
 const amanhaRows = d.agendamentos.filter(a => emDia(a, amanhaData) && OCCUPIED_APPOINTMENT_STATUSES.includes(a.status)).sort((a,b) => a.dataHora.getTime()-b.dataHora.getTime())
 const naEspera = hoje.filter(a => a.status === 'agendado' && a.chegadaEm).sort((a,b) => a.chegadaEm!.getTime()-b.chegadaEm!.getTime()).map(a => ({ ...ident(a,d,papel), horario: civil(a.dataHora), chegadaEm: a.chegadaEm!.toISOString(), esperaMin: Math.max(0, Math.floor((now.getTime()-a.chegadaEm!.getTime())/60000)) }))
 const emAtendimento = hoje.filter(a => ['em_atendimento','em_andamento'].includes(a.status) && a.iniciadoEm).map(a => ({ ...ident(a,d,papel), iniciadoEm: a.iniciadoEm!.toISOString(), previstoFim: civil(new Date(a.dataHora.getTime()+duracaoTotalAgendamento(a)*60000)) }))
 const proximas = hoje.filter(a => a.status === 'agendado' && !a.chegadaEm && civil(a.dataHora) >= agora).sort((a,b) => a.dataHora.getTime()-b.dataHora.getTime()).slice(0,8).map(a => ({ ...ident(a,d,papel), confirmacao: a.confirmadoEm?'confirmada' as const:'pendente' as const, horario: civil(a.dataHora), duracaoMin: duracaoTotalAgendamento(a), status: a.status }))
 const lacunas: { profissional: Pessoa; inicio: string; fim: string; minutos: number }[] = []
 const horas = expediente(d, data)
 if (horas && data >= agora.slice(0,10)) for (const p of d.profissionais) {
  const turno=expedienteProfissional(d,data,p.id); if(!turno) continue
  const from = Math.max(turno[0], data === agora.slice(0,10) ? Number(agora.slice(11,13))*60+Number(agora.slice(14,16)) : turno[0]); let cursor = from
  for (const [a,b] of [...ocupados(hoje,p.id,data,from,turno[1]),...(d.reservasEspera??[]).filter(o=>o.profissionalId===p.id&&o.inicio.startsWith(data)&&o.reservadoAte>now.toISOString()).map(o=>{const a=Number(o.inicio.slice(11,13))*60+Number(o.inicio.slice(14,16));return [a,a+o.duracaoMin] as [number,number]})].sort((a,b)=>a[0]-b[0])) { if (a-cursor >= 30) lacunas.push({ profissional:p, inicio:civilMin(data,cursor), fim:civilMin(data,a), minutos:a-cursor }); cursor = Math.max(cursor,b) }
  if (turno[1]-cursor >= 30) lacunas.push({ profissional:p, inicio:civilMin(data,cursor), fim:civilMin(data,turno[1]), minutos:turno[1]-cursor })
 }
 const minutos = d.profissionais.reduce((sum,p)=>{const t=expedienteProfissional(d,data,p.id);return sum+(t ? t[1]-t[0] : 0)},0)
 const ocupado = d.profissionais.reduce((sum,p)=>{const t=expedienteProfissional(d,data,p.id);return sum+(t ? ocupados(hoje,p.id,data,t[0],t[1]).reduce((n,[a,b])=>n+b-a,0) : 0)},0)
 const ocupacaoPct = minutos > 0 ? Math.min(100,Math.round(ocupado/minutos*100)) : 0
 const equipe = d.profissionais.map(profissional => {
  const atendimentos = hoje.filter(a => a.profissionalId === profissional.id && OCCUPIED_APPOINTMENT_STATUSES.includes(a.status))
  const proximo = atendimentos.filter(a => a.status === 'agendado' && civil(a.dataHora) >= agora).sort((a,b) => a.dataHora.getTime()-b.dataHora.getTime())[0]
  const status = !expedienteProfissional(d,data,profissional.id) ? 'folga' as const : atendimentos.some(a => ['em_atendimento','em_andamento'].includes(a.status)) ? 'atendendo' as const : 'livre' as const
  return { profissional, status, proximoHorario: proximo ? civil(proximo.dataHora) : null, atendimentosHoje: atendimentos.length }
 })
 const ativosHoje=hoje.filter(a=>OCCUPIED_APPOINTMENT_STATUSES.includes(a.status))
 const primeira=(a:Atendimento)=>d.primeiraVisita?.[a.id]??d.primeiraVisita?.[a.clienteId]??true
 const resumoHoje={semConfirmar:ativosHoje.filter(a=>!a.confirmadoEm).length,primeiraVisita:ativosHoje.filter(primeira).length,...(papel==='gestor'||papel==='recepcionista'?{comCuidado:[...new Map(ativosHoje.filter(a=>d.cuidadosTextos?.[a.clienteId]).map(a=>[a.clienteId,{clienteNome:a.cliente.nome,texto:d.cuidadosTextos![a.clienteId]}])).values()]}:{})}
 const ocupacaoAmanha=montarSemana(d,amanhaData).dias[0].ocupacaoPct
 return { reservasEspera:(d.reservasEspera??[]).filter(o=>o.inicio.startsWith(data)&&o.reservadoAte>now.toISOString()),resumoHoje,data, timeZone:d.salon.timeZone, agora:now.toISOString(), ocupacaoPct, equipe, resumo:{ total:hoje.length, concluidos:hoje.filter(a=>a.status==='finalizado').length, cancelados:hoje.filter(a=>a.status==='cancelado').length, naoCompareceu:hoje.filter(a=>['nao_compareceu','no_show','nao-compareceu'].includes(a.status)).length }, naEspera, emAtendimento, proximas, lacunas, amanha: { ocupacaoPct:ocupacaoAmanha,semConfirmar:amanhaRows.filter(a=>!a.confirmadoEm).length,primeiraVisita:amanhaRows.filter(primeira).length,total:amanhaRows.length, primeiro:amanhaRows[0] ? civil(amanhaRows[0].dataHora) : null, porProfissional:d.profissionais.map(profissional=>({ profissional, total:amanhaRows.filter(a=>a.profissionalId===profissional.id).length })) } }
}
export function montarSemana(d:BalcaoDados,inicio:string){
 validarData(inicio)
 const dias=Array.from({length:7},(_,i)=>{
  const data=maisDias(inicio,i),horas=expediente(d,data),rows=d.agendamentos.filter(a=>emDia(a,data)&&OCCUPIED_APPOINTMENT_STATUSES.includes(a.status))
  const capacidades=d.profissionais.map(p=>{const turno=expedienteProfissional(d,data,p.id),minutos=turno?turno[1]-turno[0]:0,ocupado=turno?ocupados(rows,p.id,data,turno[0],turno[1]).reduce((s,[a,b])=>s+b-a,0):0;return {p,minutos,ocupado}})
  const minutos=capacidades.reduce((s,x)=>s+x.minutos,0),ocupado=capacidades.reduce((s,x)=>s+x.ocupado,0)
  return {reservasEspera:(d.reservasEspera??[]).filter(o=>o.inicio.startsWith(data)),data,fechado:!horas,atendimentos:rows.length,ocupacaoPct:minutos>0?Math.min(100,Math.round(ocupado/minutos*100)):0,porProfissional:capacidades.map(({p,minutos,ocupado})=>({profissionalId:p.id,nome:p.nome,atendimentos:rows.filter(a=>a.profissionalId===p.id).length,ocupacaoPct:minutos>0?Math.min(100,Math.round(ocupado/minutos*100)):0}))}
 })
 return {inicio,fim:maisDias(inicio,7),timeZone:d.salon.timeZone,dias}
}

export async function adicionarDinheiroHoje<T extends object>(resultado: T, papel: string, consultar: () => Promise<{ recebido: number; previsto: number }>): Promise<T & { dinheiro?: { recebido: number; previsto: number } }> {
 return papel === 'gestor' ? { ...resultado, dinheiro: await consultar() } : resultado
}

/** Capacidades e minutos ocupados, respeitando escala, feriados e sobreposições. */
export function metricasOcupacao(d:BalcaoDados,inicio:string,fim:string){
 validarData(inicio);validarData(fim)
 const profissionais=d.profissionais.map(p=>({id:p.id,nome:p.nome,minutos:0,ocupados:0})),porHora=new Map<string,{diaSemana:number;hora:number;minutos:number;ocupados:number}>(),diasUteis:string[]=[]
 for(let dia=inicio;dia<=fim;dia=maisDias(dia,1)){
  let aberto=false
  for(const p of profissionais){
   const turno=expedienteProfissional(d,dia,p.id);if(!turno)continue
   aberto=true;const [inicioMin,fimMin]=turno,intervalos=ocupados(d.agendamentos,p.id,dia,inicioMin,fimMin)
   p.minutos+=fimMin-inicioMin;p.ocupados+=intervalos.reduce((s,[a,b])=>s+b-a,0)
   for(let hora=Math.floor(inicioMin/60);hora*60<fimMin;hora++){
    const a=Math.max(inicioMin,hora*60),b=Math.min(fimMin,(hora+1)*60),diaSemana=new Date(dia+'T00:00:00Z').getUTCDay(),key=`${diaSemana}:${hora}`
    const x=porHora.get(key)??{diaSemana,hora,minutos:0,ocupados:0};x.minutos+=b-a;x.ocupados+=intervalos.reduce((s,[i,f])=>s+Math.max(0,Math.min(b,f)-Math.max(a,i)),0);porHora.set(key,x)
   }
  }
  if(aberto)diasUteis.push(dia)
 }
 return {minutos:profissionais.reduce((s,p)=>s+p.minutos,0),ocupados:profissionais.reduce((s,p)=>s+p.ocupados,0),profissionais,porHora:[...porHora.values()].sort((a,b)=>a.diaSemana-b.diaSemana||a.hora-b.hora),diasUteis}
}
