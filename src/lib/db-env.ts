import fs from 'node:fs'
import path from 'node:path'

export function resolveDatabaseUrl(env: Record<string, string | undefined> = process.env) {
  return env.DATABASE_URL ?? ''
}

export function applyDefaultDatabaseUrl(env: Record<string, string | undefined> = process.env) {
  if (env.DATABASE_URL) {
    return env.DATABASE_URL
  }

  const fallbackDatabasePath = path.resolve(process.cwd(), 'prisma/dev.db')
  const fallbackDatabaseUrl = `file:${fallbackDatabasePath}`

  if (!fs.existsSync(path.dirname(fallbackDatabasePath))) {
    fs.mkdirSync(path.dirname(fallbackDatabasePath), { recursive: true })
  }

  env.DATABASE_URL = fallbackDatabaseUrl
  return fallbackDatabaseUrl
}
