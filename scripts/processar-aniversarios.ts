import { db } from '../src/lib/db'
import { processarAniversarios } from '../src/modules/comunicacao'
async function main(){for(const {id} of await db.salon.findMany({select:{id:true}}))console.log(JSON.stringify({salonId:id,...await processarAniversarios(id)}))}
main().catch(e=>{console.error(e instanceof Error?e.message:'Falha ao preparar aniversários');process.exitCode=1}).finally(()=>db.$disconnect())
