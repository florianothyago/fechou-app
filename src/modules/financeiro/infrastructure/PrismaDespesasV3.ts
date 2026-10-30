import { appendEvents } from '@/shared/events/transactional-outbox'
import { db } from '@/lib/db'
import { assertActiveIdentity } from '@/modules/identidade'
import { NotFoundError } from '@/shared/errors/domain-errors'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import { instantToCivilDate,toInstant,toIanaTimeZone } from '@/shared/civil-time'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import type { DespesasRepo,DespesasTx } from '../application/use-cases/DespesasV3'
import { PrismaFinanceiroTx } from './PrismaFinanceiroTx'
import { diaCaixa } from '../application/use-cases/CaixaV3'
export class PrismaDespesasV3 implements DespesasRepo{
 run<T>(salonId:string,ctx:TenantRequestContext|null,fn:(tx:DespesasTx)=>Promise<T>):Promise<T>{return withSerializableTx(db,async tx=>{
  if(ctx)assertActiveIdentity(ctx,await new PrismaFinanceiroTx(tx,ctx).activeIdentity(ctx.userId))
  const salon=await tx.salon.findUnique({where:{id:salonId},select:{timeZone:true}})
  if(!salon)throw new NotFoundError('Salão não encontrado')
  const port:DespesasTx={
   hoje:async now=>salon.timeZone?instantToCivilDate(toInstant(now),toIanaTimeZone(salon.timeZone)):now.toISOString().slice(0,10),
   criar:async(d,now)=>{
    const closings=await tx.fechamentoCaixa.findMany({where:{salonId,data:{gte:new Date(d.pagaEm+'T00:00Z')}},select:{data:true,fechadoEm:true,createdAt:true}})
    const caixaData=diaCaixa(now,salon.timeZone,closings.map(c=>({data:c.data.toISOString().slice(0,10),fechadoEm:c.fechadoEm??c.createdAt})),d.pagaEm)
    const row=await tx.despesa.create({data:{...d,salonId,pagaEm:new Date(d.pagaEm+'T00:00Z'),criadaEm:now,caixaData}})
    await appendEvents(tx,{salonId,actorId:ctx?.userId??'system:recorrentes'},'despesa:lancar',row.id,[{eventType:'despesa.lancada',schemaVersion:1,salonId,aggregateType:'Despesa',aggregateId:row.id,occurredAt:now,payload:{salonId,despesaId:row.id,competencia:row.competencia,valorCentavos:row.valorCentavos}}])
    return row
   },
   listar:mes=>tx.despesa.findMany({where:{salonId,competencia:mes},orderBy:[{criadaEm:'desc'},{id:'asc'}]}),
   recorrentes:()=>tx.despesaRecorrente.findMany({where:{salonId},orderBy:[{diaDoMes:'asc'},{id:'asc'}]}),
   salvarRecorrente:async d=>{
    const {id,...data}=d
    if(!id)return tx.despesaRecorrente.create({data:{...data,salonId}})
    if(!await tx.despesaRecorrente.findFirst({where:{id,salonId}}))throw new NotFoundError('Recorrência não encontrada')
    return tx.despesaRecorrente.update({where:{id,salonId},data})
   },
   jaLancada:async(recorrenteId,competencia)=>!!await tx.despesa.findUnique({where:{salonId_recorrenteId_competencia:{salonId,recorrenteId,competencia}},select:{id:true}}),
  }
  return fn(port)
 })}
}
