export type AgendaActor = {salonId:string; actorId:string; role:'gestor'|'profissional'|'public'; profissionalId?:string|null; bookingId?:string}
export type AgendaInput = Record<string,any>
export interface IAgendaRepository {
  create(actor:AgendaActor,input:AgendaInput,operationId:string):Promise<any>
  change(actor:AgendaActor,action:'reagendar'|'cancelar'|'no-show'|'adicional',input:AgendaInput,operationId:string):Promise<any>
  block(actor:AgendaActor,input:AgendaInput,operationId:string):Promise<any>
  unblock(actor:AgendaActor,id:string,operationId:string):Promise<any>
}
