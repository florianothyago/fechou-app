import type { ArmazenamentoDeFotos } from '../application/ports/ArmazenamentoDeFotos'
import { fotosMemoria } from './ArmazenamentoFotosMemoria'
import { SupabaseStorageFotos } from './SupabaseStorageFotos'

export function obterArmazenamentoDeFotos(): ArmazenamentoDeFotos {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY

  return url && key && process.env.NODE_ENV !== 'test' && process.env.VITEST !== 'true'
    ? new SupabaseStorageFotos({ url, serviceRoleKey: key })
    : fotosMemoria
}
