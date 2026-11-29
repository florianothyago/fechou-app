import type { IUnitOfWork } from '@/shared/application/ports/IUnitOfWork'
export type EsperaItem={id:string;salonId:string;clienteId:string;servicoId:string;profissionalId:string|null;data:string;periodo:string;posicao:number;status:string;avisadaEm:Date|null;expiraEm:Date|null;reservadoAte?:Date|null;ofertaToken?:string|null;inicioOferta?:string|null;profissionalOfertaId?:string|null;duracaoOfertaMin?:number|null}
export type EsperaInput={servicoId:string;profissionalId?:string;clienteNome:string;clienteTelefone:string;data:string;periodo:'qualquer'|'manha'|'tarde';origem?:string}
export interface EsperaTx {
 liberar(salonId:string,id:string|undefined,token:string|undefined,now:Date):Promise<void>
 listarPendentes(salonId:string):Promise<EsperaItem[]>
 regras(salonId:string):Promise<{ativa:boolean;prazoMin:number}>
 horarios(salonId:string,item:Pick<EsperaItem,'servicoId'|'profissionalId'|'data'>,now:Date):Promise<{inicio:string;profissionalId:string;duracaoMin?:number}[]>
 atualizar(id:string,change:Partial<EsperaItem>):Promise<void>
 avisar(item:EsperaItem,horario:{inicio:string;profissionalId:string},now:Date):Promise<void>
 entrar(salonId:string,input:EsperaInput,now:Date):Promise<{id:string;posicao:number;criada:boolean}>
}
export type EsperaRepository=IUnitOfWork<EsperaTx>
