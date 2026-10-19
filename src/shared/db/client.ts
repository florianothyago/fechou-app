import { PrismaClient } from '@prisma/client'

const MONEY_FIELDS = new Set([
  'aluguelMensal', 'precoBase', 'preco', 'valorFixo', 'valorTotal',
  'valorServicos', 'valorGorjeta', 'valorItem', 'valor', 'saldoAPagar',
  'valorDesconto',
])
const PERCENTAGE_FIELDS = new Set(['percentualA', 'percentualB', 'percentualC'])

function isPlainObject(value: object): value is Record<string, unknown> {
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

function scaleInput(value: unknown, factor: number): unknown {
  if (typeof value === 'number') return Math.round(value * factor)
  if (Array.isArray(value)) return value.map(item => scaleInput(item, factor))
  if (value && typeof value === 'object' && isPlainObject(value)) {
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, scaleInput(child, factor)]))
  }
  return value
}

export function normalizeArgs(value: unknown, key?: string): unknown {
  if (MONEY_FIELDS.has(key ?? '')) return scaleInput(value, 100)
  if (PERCENTAGE_FIELDS.has(key ?? '')) return scaleInput(value, 100)
  if (Array.isArray(value)) return value.map(item => normalizeArgs(item))
  if (value && typeof value === 'object' && isPlainObject(value)) {
    return Object.fromEntries(Object.entries(value).map(([childKey, child]) => [childKey, normalizeArgs(child, childKey)]))
  }
  return value
}

export function denormalizeResult(value: unknown, key?: string): unknown {
  if (MONEY_FIELDS.has(key ?? '') && typeof value === 'number') return value / 100
  if (PERCENTAGE_FIELDS.has(key ?? '') && typeof value === 'number') return value / 100
  if (Array.isArray(value)) return value.map(item => denormalizeResult(item))
  if (value && typeof value === 'object' && isPlainObject(value)) {
    return Object.fromEntries(Object.entries(value).map(([childKey, child]) => [childKey, denormalizeResult(child, childKey)]))
  }
  return value
}

function createDb(): PrismaClient {
  return new PrismaClient({ log: ['query'] }).$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }: { args: unknown; query: (args: unknown) => Promise<unknown> }) {
          const result = await query(normalizeArgs(args))
          return denormalizeResult(result)
        },
      },
    },
  }) as unknown as PrismaClient
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const db =
  globalForPrisma.prisma ??
  createDb()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
