// Read-only aggregate inventory: no salon identifiers or personal information.
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()
try {
  const [total, pending] = await Promise.all([
    prisma.salon.count(),
    prisma.salon.count({ where: { timeZone: null } }),
  ])
  console.log(JSON.stringify({ total, semFusoConfirmado: pending, comFuso: total - pending }))
} finally {
  await prisma.$disconnect()
}
