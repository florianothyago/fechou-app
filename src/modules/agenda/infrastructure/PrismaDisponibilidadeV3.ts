import { bloqueiosEspera } from '../application/queries/oferta-espera'
import type { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { OCCUPIED_APPOINTMENT_STATUSES } from '@/lib/agenda-status'
import { duracaoTotalAgendamento } from '@/lib/agenda-duration'
import { NotFoundError, ValidationError } from '@/shared/errors/domain-errors'
import { civilAgora, maisDias } from '../application/queries/balcao'
import { calcularDiaDisponivel } from '../application/queries/disponibilidade-v3'

type Input = {slug:string;servicoId:string;adicionais:string[];profissionalId?:string;data?:string;mes?:string;ofertaToken?:string}
export async function disponibilidadeV3(input:Input, now=new Date(),client:Prisma.TransactionClient=db) {
 if (!input.slug || !input.servicoId || (!!input.data === !!input.mes)) throw new ValidationError('Informe serviço e data ou mês')
 const salon=await client.salon.findUnique({where:{slug:input.slug}})
 if(!salon) throw new NotFoundError('Salão não encontrado')
 const service=await client.servico.findFirst({where:{id:input.servicoId,salonId:salon.id,ativo:true},include:{upsells:{where:{adicional:{salonId:salon.id,ativo:true}},include:{adicional:true}}}})
 if(!service) throw new NotFoundError('Serviço não encontrado')
 const extras=[...new Set(input.adicionais)]
 if(extras.length!==input.adicionais.length || extras.some(id=>!service.upsells.some(u=>u.adicional.id===id))) throw new ValidationError('Adicional inválido')
 const duracaoMin=service.duracaoMinutos+service.upsells.filter(x=>extras.includes(x.adicional.id)).reduce((sum,x)=>sum+x.adicional.duracaoMinutos,0)
 let inicio:string, dias:number
 if(input.data) { inicio=input.data; dias=1 }
 else {
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.mes!)) throw new ValidationError('Mês inválido')
  inicio=`${input.mes}-01`; const [year,month]=input.mes!.split('-').map(Number); dias=new Date(Date.UTC(year,month,0)).getUTCDate()
 }
 try { maisDias(inicio,0) } catch { throw new ValidationError('Data inválida') }
 const fim=maisDias(inicio,dias)
 const regra=await client.reguaComissao.findFirst({where:{OR:[{servicoId:service.id,servico:{salonId:salon.id},OR:[{salonId:salon.id},{salonId:null}]},{salonId:salon.id,servicos:{some:{salonId:salon.id,servicoId:service.id}}}]},select:{id:true}})
 const [profs,horarios,feriados,appointments,ofertas]=await Promise.all([
  client.profissional.findMany({where:{salonId:salon.id,ativo:true,OR:[{tipoVinculo:'sublocada'},...(regra?[{geraFinanceiro:true}]:[])],...(input.profissionalId?{id:input.profissionalId}:{}),servicosHabilitados:{some:{salonId:salon.id,servicoId:service.id}}},select:{id:true,ausencias:{where:{salonId:salon.id,inicio:{lt:fim},fim:{gte:inicio}},select:{inicio:true,fim:true}},escalas:{where:{salonId:salon.id},select:{diaSemana:true,abreMin:true,fechaMin:true}}}}),
  client.horarioFuncionamento.findMany({where:{salonId:salon.id},select:{diaSemana:true,abreMin:true,fechaMin:true}}),
  client.feriado.findMany({where:{salonId:salon.id,data:{gte:inicio,lt:fim}},select:{data:true,fechado:true,abreMin:true,fechaMin:true}}),
  client.agendamento.findMany({where:{salonId:salon.id,dataHora:{gte:new Date(`${inicio}T00:00:00Z`),lt:new Date(`${fim}T00:00:00Z`)},status:{in:OCCUPIED_APPOINTMENT_STATUSES}},select:{profissionalId:true,dataHora:true,duracaoMinutos:true,servico:{select:{duracaoMinutos:true}},adicionais:{select:{adicional:{select:{duracaoMinutos:true}}}}}}),
  client.listaEspera.findMany({where:{salonId:salon.id,status:'avisada',reservadoAte:{gt:now},data:{gte:inicio,lt:fim}}}),
 ])
 if(input.profissionalId && !profs.length) throw new NotFoundError('Profissional não habilitada')
 const agora=civilAgora(now,salon.timeZone), hoje=agora.slice(0,10)
 const result=Array.from({length:dias},(_,index)=>{
  const data=maisDias(inicio,index), diaSemana=new Date(`${data}T00:00:00Z`).getUTCDay()
  const funcionamento=horarios.length ? horarios.find(h=>h.diaSemana===diaSemana) ?? null : {abreMin:salon.horaAbertura,fechaMin:salon.horaFechamento}
  const agendamentos=appointments.filter(a=>a.dataHora.toISOString().slice(0,10)===data).map(a=>({profissionalId:a.profissionalId,inicioMin:a.dataHora.getUTCHours()*60+a.dataHora.getUTCMinutes(),duracaoMin:duracaoTotalAgendamento(a)}))
  agendamentos.push(...bloqueiosEspera(ofertas,now,service.id,input.ofertaToken).filter(o=>o.inicioOferta!.startsWith(data)).map(o=>({profissionalId:o.profissionalOfertaId!,inicioMin:Number(o.inicioOferta!.slice(11,13))*60+Number(o.inicioOferta!.slice(14,16)),duracaoMin:o.duracaoOfertaMin!})))
  const regras={data,hoje,agora,timeZone:salon.timeZone,agoraInstant:now,janelaDias:salon.janelaReservaDias,antecedenciaMin:salon.antecedenciaReservaMin,funcionamento,feriado:feriados.find(f=>f.data===data)??null,duracaoMin,profissionais:profs.filter(p=>!p.ausencias?.some(a=>a.inicio<=data&&a.fim>=data)).map(p=>({id:p.id,escala:p.escalas})),agendamentos}
  const r=calcularDiaDisponivel(regras),esperaPossivel=r.nivel==='lotado'&&calcularDiaDisponivel({...regras,agendamentos:[]}).horarios.length>0
  return {data,...r,esperaPossivel}
 })
 if(input.data) return {data:inicio,horarios:result[0].horarios,proximoLivre:result[0].horarios[0]?.inicio ?? null}
 return {mes:input.mes!,timeZone:salon.timeZone,ultimoDiaAberto:maisDias(hoje,salon.janelaReservaDias),dias:result.map(d=>({data:d.data,nivel:d.nivel,listaEspera:salon.listaEsperaAtiva && d.esperaPossivel && d.nivel==='lotado' && d.data>=hoje && d.data<=maisDias(hoje,salon.janelaReservaDias)}))}
}
