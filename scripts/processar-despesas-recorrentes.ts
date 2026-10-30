import { db } from '../src/lib/db'
import { processarDespesasRecorrentes } from '../src/modules/financeiro'
async function main(){for(const {id} of await db.salon.findMany({select:{id:true}}))console.log(JSON.stringify({salonId:id,...await processarDespesasRecorrentes(id)}))}
main().catch(e=>{console.error(e instanceof Error?e.message:'Falha ao processar recorrentes');process.exitCode=1}).finally(()=>db.$disconnect())
