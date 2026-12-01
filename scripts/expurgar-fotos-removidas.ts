import { db } from '../src/lib/db'
import { expurgarFotosRemovidas } from '../src/modules/catalogo/infrastructure/expurgarFotosRemovidas'
import { SupabaseStorageFotos } from '../src/modules/catalogo/infrastructure/SupabaseStorageFotos'
import { sairJob } from './operational-job'

await sairJob('expurgo_fotos', async signal => {
  const url = process.env.SUPABASE_URL?.trim()
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !serviceRoleKey || !process.env.DATABASE_URL) {
    return { falhas: 1, motivo: 'configuration_missing', apagadas: 0 }
  }
  return expurgarFotosRemovidas(new SupabaseStorageFotos({ url, serviceRoleKey }), new Date(), { signal })
}, () => db.$disconnect())
