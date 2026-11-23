import { db } from '../src/lib/db'
import { expurgarFotosRemovidas } from '../src/modules/catalogo/infrastructure/expurgarFotosRemovidas'
import { SupabaseStorageFotos } from '../src/modules/catalogo/infrastructure/SupabaseStorageFotos'

async function main() {
  const url = process.env.SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceRoleKey || !process.env.DATABASE_URL) {
    throw new Error('Faltam variáveis do banco ou do armazenamento de fotos')
  }
  const resultado = await expurgarFotosRemovidas(new SupabaseStorageFotos({ url, serviceRoleKey }))
  console.log(JSON.stringify(resultado))
  if (resultado.falhas > 0) process.exitCode = 1
}

main().catch(() => {
  console.error('Falha ao expurgar fotos removidas')
  process.exitCode = 1
}).finally(() => db.$disconnect())
