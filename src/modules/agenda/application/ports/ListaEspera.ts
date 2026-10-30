import type { IUnitOfWork } from '@/shared/application/ports/IUnitOfWork'
export type EsperaItem={id:string;salonId:string;clienteId:string;servicoId:string;profissionalId:string|null;data:string;periodo:string;posicao:number;status:string;avisadaEm:Date|null;expiraEm:Date|null}
export type EsperaInput={servicoId:string;profissionalId?:string;clienteNome:string;clienteTelefone:string;data:string;periodo:'qualquer'|'manha'|'tarde';origem?:string}
export interface EsperaTx {
 listarPendentes(salonId:string):Promise<EsperaItem[]>
 regras(salonId:string):Promise<{ativa:boolean;prazoMin:number}>
 horarios(salonId:string,item:Pick<EsperaItem,'servicoId'|'profissionalId'|'data'>,now:Date):Promise<{inicio:string;profissionalId:string}[]>
 atualizar(id:string,change:{status:string;avisadaEm?:Date;expiraEm?:Date}):Promise<void>
 avisar(item:EsperaItem,horario:{inicio:string;profissionalId:string},now:Date):Promise<void>
 entrar(salonId:string,input:EsperaInput,now:Date):Promise<{id:string;posicao:number}>
}
export type EsperaRepository=IUnitOfWork<EsperaTx>
