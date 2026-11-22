import type { ArmazenamentoDeFotos } from '../application/ports/ArmazenamentoDeFotos'
import { fotosMemoria } from './ArmazenamentoFotosMemoria'
import { SupabaseStorageFotos } from './SupabaseStorageFotos'

export function obterArmazenamentoDeFotos(): ArmazenamentoDeFotos {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (url && key && process.env.VITEST !== 'true') {
    try {
      return new SupabaseStorageFotos({ url, serviceRoleKey: key })
    } catch {
      return fotosMemoria
    }
  }

  return fotosMemoria
}
