import type { ArmazenamentoDeFotos } from '../application/ports/ArmazenamentoDeFotos'
import { fotosMemoria } from './ArmazenamentoFotosMemoria'
import { SupabaseStorageFotos } from './SupabaseStorageFotos'

let avisouConfiguracaoAusente = false

export function obterArmazenamentoDeFotos(): ArmazenamentoDeFotos {
  if (process.env.NODE_ENV === 'test' || process.env.VITEST === 'true') return fotosMemoria

  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (url && key) return new SupabaseStorageFotos({ url, serviceRoleKey: key })

  if (process.env.NODE_ENV === 'production' && !avisouConfiguracaoAusente) {
    console.warn('Storage de fotos sem SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY. As fotos em memória são perdidas ao reiniciar o servidor.')
    avisouConfiguracaoAusente = true
  }
  return fotosMemoria
}
