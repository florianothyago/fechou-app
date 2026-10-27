import { NotFoundError, ValidationError } from '@/shared/errors/domain-errors'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { requireRole } from '@/shared/http/tenant-context'
import { normalizePhone } from '../../domain/PhoneNormalizer'
import { retention } from '../../domain/RetentionPolicy'
import type { HistoryResult, QueueResult, SaveResult } from '../ports/ClientesResults'
import type { CustomerHistorySnapshot, CustomerWrite, IClientesRepository } from '../ports/IClientesRepository'

const formatHora = (d: Date) =>
 d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })
const formatDate = (d: Date) =>
 d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: '2-digit', timeZone: 'UTC' })

export function buildCustomerHistoryResult(snapshot: CustomerHistorySnapshot): HistoryResult {
 const { customer, appointments } = snapshot
 const itens = appointments.map((a) => ({
  id: a.id,
  data: formatDate(new Date(a.dataHora)),
  horario: formatHora(new Date(a.dataHora)),
  profissional: a.profissional.nome,
  servico: a.servico.nome,
  adicionais: a.adicionais.map((ad) => ad.adicional.nome),
  status: a.status,
  valor: a.pagamentos[0]?.valorTotal ?? 0,
  formaPagamento: a.pagamentos[0]?.formaPagamento ?? '',
 }))

 const finalizados = appointments.filter((a) => a.status === 'finalizado')
 const totalGasto = finalizados.reduce((sum, a) => sum + (a.pagamentos[0]?.valorTotal ?? 0), 0)
 const cancelados = appointments.filter((a) => a.status === 'cancelado').length
 const naoCompareceu = appointments.filter((a) => a.status === 'nao_compareceu').length
 const ultimaVisita = finalizados.length > 0 ? formatDate(new Date(finalizados[0].dataHora)) : null

 return {
  cliente: { id: customer.id, nome: customer.nome, telefone: customer.telefone },
  estatisticas: {
   totalAtendimentos: finalizados.length,
   totalGasto: Math.round(totalGasto * 100) / 100,
   cancelados,
   naoCompareceu,
   ultimaVisita,
  },
  agendamentos: itens,
 }
}

export class ClientesUseCases{
 constructor(private readonly repo:IClientesRepository){}
 list(ctx:TenantRequestContext){requireRole(ctx,['gestor']);return this.repo.list(ctx)}
 async save(ctx:TenantRequestContext,input:{id?:string;nome:string;telefone?:string;optOutComunicacao?:boolean}):Promise<SaveResult>{
  requireRole(ctx,['gestor']);if(!input.nome?.trim())throw new ValidationError('nome e obrigatorio')
  if(input.optOutComunicacao!==undefined&&typeof input.optOutComunicacao!=='boolean')throw new ValidationError('Opt-out inválido')
  const write:CustomerWrite={
   nome:input.nome.trim(),
   ...(input.telefone!==undefined?{telefone:normalizePhone(input.telefone)}:{}),
   ...(input.optOutComunicacao!==undefined?{optOutComunicacao:input.optOutComunicacao}:{}),
  }
  if(typeof this.repo.unitOfWork==='function'){
   return this.repo.unitOfWork(ctx).run(async tx=>{
    if(input.id){
     const existing=await tx.activeCustomer(input.id)
     if(!existing)throw new NotFoundError('Cliente nao encontrado')
     return tx.updateCustomer(input.id,write)
    }
    return tx.insertCustomer(write)
   })
  }
  return this.repo.save(ctx,{...(input.id?{id:input.id}:{}),...write})
 }
 async history(ctx:TenantRequestContext,id:string):Promise<HistoryResult>{
  requireRole(ctx,['gestor'])
  if(typeof this.repo.historyData==='function'){
   const snapshot=await this.repo.historyData(ctx,id)
   if(!snapshot)throw new NotFoundError('Cliente nao encontrado')
   return buildCustomerHistoryResult(snapshot)
  }
  return this.repo.history(ctx,id)
 }
 async queue(ctx:TenantRequestContext,now=new Date()):Promise<QueueResult>{
  requireRole(ctx,['gestor'])
  const candidates=await this.repo.retentionCandidates(ctx,now)
  const items=candidates.map(({retention:input,...customer})=>({...customer,...retention(input)}))
  return {clientes:items.filter(c=>c.elegivel).sort((a,b)=>b.atrasoRelativo-a.atrasoRelativo),bloqueados:items.filter(c=>!c.elegivel)}
 }
}
