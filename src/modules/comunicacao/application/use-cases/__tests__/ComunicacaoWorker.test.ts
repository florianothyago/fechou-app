import {describe,expect,it,vi} from 'vitest'
import {processAvailableCommunications} from '../ComunicacaoWorker'

describe('CommunicationWorker',()=>{
 it('drains each tenant in bounded batches and isolates tenant failures',async()=>{
  const calls:Array<[string,string]>=[],counts=new Map<string,number>()
  const result=await processAvailableCommunications({
   listSalonIds:async()=>['salon-a','salon-b','salon-c'],
   process:async(ctx,limit)=>{
    calls.push([ctx.salonId,ctx.userId]);expect(ctx.role).toBe('gestor');expect(limit).toBe(2)
    if(ctx.salonId==='salon-b')throw new Error('tenant failure')
    const count=(counts.get(ctx.salonId)??0)+1;counts.set(ctx.salonId,count)
    return count===1?{processados:2,enviados:1,falhas:0}:{processados:0,enviados:0,falhas:0}
   }
  },{batchSize:2,onTenantError:vi.fn()})
  expect(result).toEqual({tenants:3,processados:4,enviados:2,falhas:0,tenantErrors:1})
  expect(calls.filter(([salon])=>salon==='salon-a')).toHaveLength(2)
  expect(calls.some(([salon])=>salon==='salon-c')).toBe(true)
 })
 it('caps per-tenant draining to protect other tenants',async()=>{
  const process=vi.fn(async()=>({processados:1,enviados:0,falhas:0}))
  const result=await processAvailableCommunications({listSalonIds:async()=>['salon'],process},{batchSize:1,maxBatchesPerTenant:3})
  expect(result.processados).toBe(3);expect(process).toHaveBeenCalledTimes(3)
 })
})
