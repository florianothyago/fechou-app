import type {TenantRequestContext} from '@/shared/http/tenant-context'

export interface CommunicationWorkerPorts {
 listSalonIds():Promise<string[]>
 process(ctx:TenantRequestContext,limit:number):Promise<{processados:number;enviados:number;falhas:number}>
}

export interface CommunicationWorkerResult {
 tenants:number
 processados:number
 enviados:number
 falhas:number
 tenantErrors:number
}

export async function processAvailableCommunications(ports:CommunicationWorkerPorts,options:{batchSize?:number;maxBatchesPerTenant?:number;onTenantError?:(salonId:string)=>void}={}){
 const batchSize=Math.max(1,Math.min(100,options.batchSize??25)),maxBatches=Math.max(1,Math.min(20,options.maxBatchesPerTenant??4))
 const salonIds=await ports.listSalonIds(),result:CommunicationWorkerResult={tenants:salonIds.length,processados:0,enviados:0,falhas:0,tenantErrors:0}
 for(const salonId of salonIds){
  const ctx:TenantRequestContext={salonId,userId:'system:comunicacao-worker',role:'gestor',profissionalId:null}
  for(let batch=0;batch<maxBatches;batch++){
   try{
    const current=await ports.process(ctx,batchSize)
    result.processados+=current.processados;result.enviados+=current.enviados;result.falhas+=current.falhas
    if(current.processados+current.enviados+current.falhas===0)break
   }catch{
    result.tenantErrors++;options.onTenantError?.(salonId);break
   }
  }
 }
 return result
}

export async function runCommunicationWorker(ports:CommunicationWorkerPorts,options:{intervalMs?:number;signal?:AbortSignal;onTenantError?:(salonId:string)=>void;onCycleError?:()=>void}={}){
 const interval=Math.max(1000,options.intervalMs??5000)
 while(!options.signal?.aborted){
  try{await processAvailableCommunications(ports,{onTenantError:options.onTenantError})}catch{options.onCycleError?.()}
  if(options.signal?.aborted)break
  await new Promise<void>(resolve=>{
   let timer:ReturnType<typeof setTimeout>
   const finish=()=>{clearTimeout(timer);options.signal?.removeEventListener('abort',finish);resolve()}
   timer=setTimeout(finish,interval)
   options.signal?.addEventListener('abort',finish,{once:true})
   if(options.signal?.aborted)finish()
  })
 }
}
