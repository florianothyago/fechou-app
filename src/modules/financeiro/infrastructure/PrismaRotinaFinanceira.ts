import { db } from '@/lib/db'
import { civilDayBounds, toCivilDate, toIanaTimeZone } from '@/shared/civil-time'

export async function carregarDinheiroHoje(salonId: string, data: string, timeZone: string | null) {
 const civilStart = new Date(`${data}T00:00:00Z`)
 const civilEnd = new Date(civilStart.getTime() + 86400000)
 const { start, end } = timeZone ? civilDayBounds(toCivilDate(data), toIanaTimeZone(timeZone)) : { start: civilStart, end: civilEnd }
 const [pagamentos, agendamentos] = await Promise.all([
  db.pagamento.findMany({where:{dataPagamento:{gte:start,lt:end},agendamento:{salonId}},select:{valorTotal:true}}),
  db.agendamento.findMany({where:{salonId,dataHora:{gte:civilStart,lt:civilEnd},status:{in:['agendado','confirmado','em_andamento','em_atendimento','finalizado']}},select:{status:true,servico:{select:{precoBase:true}},adicionais:{select:{adicional:{select:{preco:true}}}}}}),
 ])
 const recebido = pagamentos.reduce((total,p) => total + p.valorTotal,0)
 const previsto = agendamentos.filter(a=>a.status!=='finalizado').reduce((total,a) => total + a.servico.precoBase + a.adicionais.reduce((sum,x) => sum + x.adicional.preco,0),0)
 const previstoDia=agendamentos.reduce((total,a)=>total+a.servico.precoBase+a.adicionais.reduce((sum,x)=>sum+x.adicional.preco,0),0)
 return { previstoDia:Math.round(previstoDia*100)/100,recebido: Math.round(recebido*100)/100, previsto: Math.round(previsto*100)/100 }
}
