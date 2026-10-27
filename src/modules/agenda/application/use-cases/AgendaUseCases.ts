import { parseLocalDateTime } from '@/shared/civil-time/agenda-time'
import { ForbiddenError,ValidationError } from '@/shared/errors/domain-errors'
import type { AgendaActor,AgendaBlockInput,AgendaChangeInput,AgendaCreateInput,IAgendaRepository } from '../ports/IAgendaRepository'
export class AgendaUseCases {
  constructor(private readonly repo:IAgendaRepository){}
  create(actor:AgendaActor,input:AgendaCreateInput,id:string){
    if(actor.role==='profissional')throw new ForbiddenError('Reserva administrativa exclusiva da gestora')
    if(!input.profissionalId||!input.servicoId||!input.dataHora||(!input.clienteId&&!input.clienteNome))throw new ValidationError('profissionalId, servicoId, dataHora e clienteId ou clienteNome sao obrigatorios')
    parseLocalDateTime(input.dataHora)
    return this.repo.create(actor,input,id)
  }
  change(actor:AgendaActor,action:'reagendar'|'cancelar'|'no-show'|'adicional',input:AgendaChangeInput,id:string){
    if(!input.agendamentoId)throw new ValidationError('agendamentoId obrigatorio')
    if(['no-show','adicional'].includes(action)&&actor.role!=='gestor')throw new ForbiddenError('Operação exclusiva da gestora')
    if(action==='reagendar'&&actor.role==='profissional')throw new ForbiddenError('Reagendamento administrativo exclusivo da gestora')
    if(action==='reagendar')parseLocalDateTime(input.novaDataHora??`${input.novaData}T${input.novaHora}:00`)
    return this.repo.change(actor,action,input,id)
  }
  block(actor:AgendaActor,input:AgendaBlockInput,id:string){
    if(actor.role==='public')throw new ForbiddenError('Operação privada')
    const professional=actor.role==='profissional'?actor.profissionalId:input.profissionalId
    if(!professional)throw new ValidationError('profissionalId obrigatorio')
    const duration=Number(input.duracaoMinutos??60)
    if(!Number.isInteger(duration)||duration<1||duration>1440)throw new ValidationError('duracaoMinutos deve ser um inteiro entre 1 e 1440')
    return this.repo.block(actor,{...input,profissionalId:professional,duracaoMinutos:duration},id)
  }
  unblock(actor:AgendaActor,id:string,op:string){if(actor.role==='public')throw new ForbiddenError('Operação privada');return this.repo.unblock(actor,id,op)}
}
