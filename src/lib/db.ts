import { PrismaClient } from '@prisma/client'
import { applyDefaultDatabaseUrl } from '@/lib/db-env'

applyDefaultDatabaseUrl()

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: ['query'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db