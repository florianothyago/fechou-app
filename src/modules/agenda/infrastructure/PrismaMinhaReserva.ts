import { db } from '@/lib/db'
export function carregarDetalheReserva(salonId:string,id:string) {
 return db.agendamento.findFirst({where:{id,salonId,cliente:{salonId,ativo:true},servico:{salonId},profissional:{salonId}},select:{id:true,cliente:{select:{nome:true}},salonId:true,publicActorId:true,dataHora:true,status:true,profissionalId:true,servicoId:true,profissional:{select:{id:true,nome:true}},servico:{select:{precoBase:true}},adicionais:{where:{adicional:{salonId}},select:{adicional:{select:{id:true,nome:true,preco:true}}}},salon:{select:{slug:true,timeZone:true,whatsapp:true,limiteCancelamentoLinkMin:true,endereco:true,comoChegar:true,janelaReservaDias:true}}}})
}
