import { db } from '@/shared/db/client'

export { db, normalizeArgs, denormalizeResult } from '@/shared/db/client'

export function desconectarBanco() {
  return db.$disconnect()
}
