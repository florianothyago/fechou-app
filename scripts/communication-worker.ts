import {db} from '@/lib/db'
import {comunicacao} from '@/modules/comunicacao'
import {runCommunicationWorker} from '@/modules/comunicacao/application/use-cases/ComunicacaoWorker'

const controller=new AbortController()
const stop=()=>controller.abort()
process.once('SIGINT',stop);process.once('SIGTERM',stop)

try{
 if(process.argv.includes('--check')){
  await db.$queryRaw`SELECT 1`
  console.log('communication_worker_ready; delivery remains controlled by FECHOU_WEBHOOK_DELIVERY_ENABLED')
 }else{
  await runCommunicationWorker({
   listSalonIds:async()=> (await db.salon.findMany({select:{id:true},orderBy:{id:'asc'}})).map(salon=>salon.id),
   process:(ctx,limit)=>comunicacao.process(ctx,limit)
  },{
   intervalMs:Number(process.env.FECHOU_COMMUNICATION_WORKER_INTERVAL_MS)||5000,
   signal:controller.signal,
   onTenantError:()=>console.error('communication_worker_tenant_failed'),
   onCycleError:()=>console.error('communication_worker_cycle_failed')
  })
 }
}finally{
 process.removeListener('SIGINT',stop);process.removeListener('SIGTERM',stop)
 await db.$disconnect()
}
