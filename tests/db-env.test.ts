import { describe, expect, it } from 'vitest'
import { applyDefaultDatabaseUrl, resolveDatabaseUrl } from '@/lib/db-env'

describe('db-env', () => {
  it('usa DATABASE_URL quando estiver presente', () => {
    expect(resolveDatabaseUrl({ DATABASE_URL: 'file:./custom.db' })).toBe('file:./custom.db')
  })

  it('aplica um fallback local quando DATABASE_URL não existir', () => {
    const env = {}
    const url = applyDefaultDatabaseUrl(env)

    expect(url).toContain('prisma/dev.db')
    expect(env.DATABASE_URL).toBe(url)
  })
})
