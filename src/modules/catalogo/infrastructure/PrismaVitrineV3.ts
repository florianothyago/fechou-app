import { db } from '@/lib/db'
import { NotFoundError } from '@/shared/errors/domain-errors'
import { instantToCivilDate, toIanaTimeZone, toInstant } from '@/shared/civil-time'
import { fotosMemoria } from './ArmazenamentoFotosMemoria'
import type { ArmazenamentoDeFotos } from '../application/ports/ArmazenamentoDeFotos'
const formatar = (n:number) => `${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`
export async function carregarVitrine(slug:string,now:Date,storage:ArmazenamentoDeFotos=fotosMemoria) {
 const salao=await db.salon.findUnique({where:{slug}})
 if(!salao) throw new NotFoundError('Salão não encontrado')
 const hoje=salao.timeZone ? instantToCivilDate(toInstant(now),toIanaTimeZone(salao.timeZone)) : now.toISOString().slice(0,10)
 const diaSemana=new Date(`${hoje}T00:00:00Z`).getUTCDay()
 const [servicos,horarios,feriado,pedidos]=await Promise.all([
  db.servico.findMany({where:{salonId:salao.id,ativo:true,fotos:{some:{salonId:salao.id,removidaEm:null}}},include:{fotos:{where:{salonId:salao.id,removidaEm:null},orderBy:{ordem:'asc'}},upsells:{where:{adicional:{salonId:salao.id,ativo:true}},include:{adicional:true}},profissionaisHabilitados:{where:{salonId:salao.id,profissional:{salonId:salao.id,ativo:true}},include:{profissional:{select:{id:true,nome:true}}}}},orderBy:{nome:'asc'}}),
  db.horarioFuncionamento.findMany({where:{salonId:salao.id},select:{diaSemana:true,abreMin:true,fechaMin:true}}),
  db.feriado.findFirst({where:{salonId:salao.id,data:hoje},select:{fechado:true,abreMin:true,fechaMin:true}}),
  db.agendamento.groupBy({by:['servicoId'],where:{salonId:salao.id,status:'finalizado'},_count:{_all:true}}),
 ])
 const jornada=feriado ? feriado.fechado ? null : feriado : horarios.length ? horarios.find(h=>h.diaSemana===diaSemana) ?? null : {abreMin:salao.horaAbertura,fechaMin:salao.horaFechamento}
 const abertoHoje=jornada?.abreMin!=null && jornada.fechaMin!=null ? {abre:formatar(jornada.abreMin),fecha:formatar(jornada.fechaMin)} : null
 const servicosPublicos=await Promise.all(servicos.map(async s=>({id:s.id,nome:s.nome,categoria:s.categoria,preco:s.precoBase,duracaoMin:s.duracaoMinutos,descricao:s.descricaoVitrine,fotos:(await Promise.all(s.fotos.map(f=>storage.url(f.caminho)))).filter((url):url is string=>url!==null),adicionais:s.upsells.map(({adicional:a})=>({id:a.id,nome:a.nome,preco:a.preco,duracaoMin:a.duracaoMinutos})),profissionais:s.profissionaisHabilitados.map(x=>x.profissional),totalPedidos:pedidos.find(p=>p.servicoId===s.id)?._count._all??0})))
 const comodidades=Array.isArray(salao.comodidades) ? salao.comodidades.filter((v):v is string=>typeof v==='string') : []
 return {salao:{nome:salao.nome,slug:salao.slug,endereco:salao.endereco,comoChegar:salao.comoChegar,comodidades,timeZone:salao.timeZone,abertoHoje},servicos:servicosPublicos,hoje,janelaDias:salao.janelaReservaDias}
}
