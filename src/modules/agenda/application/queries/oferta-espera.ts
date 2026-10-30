import { ConflictError } from '@/shared/errors/domain-errors'
export type OfertaEspera={id:string;clienteId:string;servicoId:string;profissionalOfertaId:string|null;inicioOferta:string|null;duracaoOfertaMin:number|null;reservadoAte:Date|null;ofertaToken:string|null;status:string}
export function ofertaAtiva(o:OfertaEspera,now:Date){return o.status==='avisada' && !!o.reservadoAte && o.reservadoAte>now && !!o.inicioOferta && !!o.profissionalOfertaId && !!o.duracaoOfertaMin}
export function bloqueiosEspera(rows:OfertaEspera[],now:Date,servicoId:string,token?:string){return rows.filter(o=>ofertaAtiva(o,now)&&!(token&&o.ofertaToken===token&&o.servicoId===servicoId))}
export function validarOfertaEspera(rows:OfertaEspera[],input:{profissionalId:string;inicio:string;duracaoMin:number;servicoId?:string;ofertaToken?:string},now:Date){
 const start=Date.parse(input.inicio.slice(0,16)+':00Z'),end=start+input.duracaoMin*60000
 const propria=input.ofertaToken?rows.find(o=>ofertaAtiva(o,now)&&o.ofertaToken===input.ofertaToken&&o.servicoId===input.servicoId&&o.profissionalOfertaId===input.profissionalId&&o.inicioOferta===input.inicio.slice(0,16)&&input.duracaoMin<=o.duracaoOfertaMin!):undefined
 if(input.ofertaToken&&!propria) throw new ConflictError('Oferta inválida ou expirada','OFERTA_ESPERA_INVALIDA')
 for(const o of rows.filter(o=>ofertaAtiva(o,now)&&o.id!==propria?.id&&o.profissionalOfertaId===input.profissionalId)) {
  const a=Date.parse(o.inicioOferta!+':00Z'),b=a+o.duracaoOfertaMin!*60000
  if(start<b&&a<end) throw new ConflictError('Horário reservado para a lista de espera','RESERVADO_LISTA_ESPERA')
 }
 return propria
}
