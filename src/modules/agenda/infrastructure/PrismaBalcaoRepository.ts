import { db } from '@/lib/db'
import { ForbiddenError, NotFoundError } from '@/shared/errors/domain-errors'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { civilAgora, maisDias, validarData, type BalcaoDados } from '../application/queries/balcao'

export async function carregarBalcao(ctx: TenantRequestContext, data: string | null, dias: number, now: Date): Promise<{ dados: BalcaoDados; inicio: string }> {
 const salon = await db.salon.findUnique({ where:{ id:ctx.salonId }, select:{ id:true,timeZone:true,horaAbertura:true,horaFechamento:true } })
 if (!salon) throw new NotFoundError('Salao nao encontrado')
 if (ctx.role === 'profissional' && !ctx.profissionalId) throw new ForbiddenError()
 const inicio = validarData(data ?? civilAgora(now,salon.timeZone).slice(0,10))
 const profissionalId = ctx.role === 'profissional' ? ctx.profissionalId! : undefined
 const [profissionais, horarios, feriados, agendamentos, faltasRows, reservasEspera] = await Promise.all([
  db.profissional.findMany({ where:{ salonId:ctx.salonId, ativo:true, ...(profissionalId ? {id:profissionalId} : {}) }, select:{id:true,nome:true,ausencias:{where:{salonId:ctx.salonId,inicio:{lt:maisDias(inicio,dias)},fim:{gte:inicio}},select:{inicio:true,fim:true}},escalas:{where:{salonId:ctx.salonId},select:{diaSemana:true,abreMin:true,fechaMin:true}}}, orderBy:{nome:'asc'} }),
  db.horarioFuncionamento.findMany({where:{salonId:ctx.salonId},select:{diaSemana:true,abreMin:true,fechaMin:true}}),
  db.feriado.findMany({where:{salonId:ctx.salonId,data:{gte:inicio,lt:maisDias(inicio,dias)}},select:{data:true,fechado:true,abreMin:true,fechaMin:true}}),
  db.agendamento.findMany({where:{salonId:ctx.salonId,dataHora:{gte:new Date(`${inicio}T00:00:00Z`),lt:new Date(`${maisDias(inicio,dias)}T00:00:00Z`)},...(profissionalId ? {profissionalId}: {})},select:{id:true,profissionalId:true,clienteId:true,servicoId:true,dataHora:true,status:true,confirmadoEm:true,chegadaEm:true,iniciadoEm:true,duracaoMinutos:true,observacoes:true,cliente:{select:{id:true,nome:true,telefone:true}},profissional:{select:{id:true,nome:true}},servico:{select:{id:true,nome:true,duracaoMinutos:true}},adicionais:{select:{adicional:{select:{duracaoMinutos:true}}}}}}),
  db.agendamento.groupBy({ by:['clienteId'], where:{salonId:ctx.salonId,status:{in:['nao_compareceu','no_show','nao-compareceu']},dataHora:{gte:new Date(`${maisDias(civilAgora(now,salon.timeZone).slice(0,10),-180)}T00:00:00Z`),lt:new Date(`${maisDias(civilAgora(now,salon.timeZone).slice(0,10),1)}T00:00:00Z`)}},_count:{_all:true} }),
  db.listaEspera.findMany({where:{salonId:ctx.salonId,status:'avisada',reservadoAte:{gt:now},data:{gte:inicio,lt:maisDias(inicio,dias)},...(profissionalId?{profissionalOfertaId:profissionalId}:{})},select:{id:true,inicioOferta:true,profissionalOfertaId:true,duracaoOfertaMin:true,reservadoAte:true}}),
 ])
 const clienteIds = [...new Set(agendamentos.map(a => a.clienteId))]
 const [historico, cuidados] = await Promise.all([
  db.agendamento.findMany({where:{salonId:ctx.salonId,clienteId:{in:clienteIds},status:'finalizado',dataHora:{lt:new Date(`${maisDias(inicio,dias)}T00:00:00Z`)}},select:{clienteId:true,dataHora:true}}),
  db.clienteCuidado.findMany({where:{salonId:ctx.salonId,clienteId:{in:clienteIds},removidoEm:null},select:{clienteId:true,...(ctx.role!=='profissional'?{texto:true}:{})},distinct:['clienteId']}),
 ])
 const primeiraVisita = Object.fromEntries(agendamentos.map(a => [a.id,!historico.some(h => h.clienteId === a.clienteId && h.dataHora < a.dataHora)]))
 return { inicio, dados:{ salon, reservasEspera:reservasEspera.filter(o=>o.inicioOferta&&o.profissionalOfertaId&&o.duracaoOfertaMin&&o.reservadoAte).map(o=>({id:o.id,inicio:o.inicioOferta!,profissionalId:o.profissionalOfertaId!,duracaoMin:o.duracaoOfertaMin!,reservadoAte:o.reservadoAte!.toISOString(),rotulo:'reservado para a lista de espera'})), profissionais:profissionais.map(({id,nome})=>({id,nome})), ausencias:Object.fromEntries(profissionais.map(p=>[p.id,p.ausencias??[]])), escalas:Object.fromEntries(profissionais.map(p=>[p.id,p.escalas])), horarios, feriados, agendamentos, primeiraVisita, cuidadosTextos:ctx.role==='profissional'?{}:Object.fromEntries(cuidados.map(c=>[c.clienteId,'texto' in c?String(c.texto):''])), cuidadosAtivos:Object.fromEntries(cuidados.map(c=>[c.clienteId,true])), faltas:Object.fromEntries(faltasRows.map(x=>[x.clienteId,x._count._all])) } }
}
