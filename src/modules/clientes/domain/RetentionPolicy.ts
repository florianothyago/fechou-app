import {daysBetweenCivilDatesUTC} from '@/shared/civil-time/agenda-time'
import {brazilPhone} from './PhoneNormalizer'
export interface RetentionInput {
 ativo:boolean;optOutComunicacao:boolean;telefone:string|null;
 datasVisitasFinalizadasUTC:Date[];temAgendamentoFuturoAtivo:boolean;
 dataUltimoDisparoPromoOuReativacaoUTC:Date|null;hojeUTC:Date;
 cicloDefaultSalaoDias?:number;cooldownDias?:number
}
export function retention(input:RetentionInput){
 const visits=[...input.datasVisitasFinalizadasUTC].sort((a,b)=>a.getTime()-b.getTime())
 const intervals=visits.slice(1).map((v,i)=>daysBetweenCivilDatesUTC(visits[i],v))
 const cicloEsperadoDias=intervals.length?Math.max(7,Math.min(180,Math.round(intervals.reduce((sum,v)=>sum+v,0)/intervals.length))):(input.cicloDefaultSalaoDias??60)
 const diasSemVir=visits.length?daysBetweenCivilDatesUTC(visits[visits.length-1],input.hojeUTC):null
 const atrasadaParaRetorno=diasSemVir!==null&&diasSemVir>=cicloEsperadoDias
 let motivoBloqueio:string|undefined
 if(!input.ativo)motivoBloqueio='INATIVA'
 else if(input.optOutComunicacao)motivoBloqueio='OPT_OUT'
 else if(!brazilPhone(input.telefone))motivoBloqueio='SEM_TELEFONE'
 else if(!visits.length)motivoBloqueio='SEM_VISITA_FINALIZADA'
 else if(!atrasadaParaRetorno)motivoBloqueio='DENTRO_DO_CICLO'
 else if(input.temAgendamentoFuturoAtivo)motivoBloqueio='AGENDAMENTO_FUTURO_ATIVO'
 else if(input.dataUltimoDisparoPromoOuReativacaoUTC&&daysBetweenCivilDatesUTC(input.dataUltimoDisparoPromoOuReativacaoUTC,input.hojeUTC)<(input.cooldownDias??15))motivoBloqueio='COOLDOWN_RECENTE'
 return {cicloEsperadoDias,origemCiclo:intervals.length?'MEDIA_HISTORICA':'DEFAULT_SALAO',diasSemVir,atrasadaParaRetorno,elegivelParaDisparoReativacao:!motivoBloqueio,elegivel:!motivoBloqueio,motivoBloqueio,atrasoRelativo:diasSemVir===null?0:diasSemVir/cicloEsperadoDias}
}
