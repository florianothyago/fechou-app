import { Prisma, PrismaClient } from '@prisma/client'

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

const models = new Map(Prisma.dmmf.datamodel.models.map(model => [model.name, model]))

export function normalizeArgs(value: unknown, key?: string, model?: string): unknown {
  if (MONEY_FIELDS.has(key ?? '')) return scaleInput(value, 100)
  if (PERCENTAGE_FIELDS.has(key ?? '')) return scaleInput(value, 100)
  if (Array.isArray(value)) return value.map(item => normalizeArgs(item, undefined, model))
  if (value && typeof value === 'object' && isPlainObject(value)) {
    return Object.fromEntries(Object.entries(value).map(([childKey, child]) => [childKey, models.get(model ?? '')?.fields.some(field => field.name === childKey && field.type === 'Json')
      ? child
      : normalizeArgs(child, childKey, models.get(model ?? '')?.fields.find(field => field.name === childKey && field.kind === 'object')?.type ?? model)]))
  }
  return value
}

export function denormalizeResult(value: unknown, key?: string, model?: string): unknown {
  if (MONEY_FIELDS.has(key ?? '') && typeof value === 'number') return value / 100
  if (PERCENTAGE_FIELDS.has(key ?? '') && typeof value === 'number') return value / 100
  if (Array.isArray(value)) return value.map(item => denormalizeResult(item, undefined, model))
  if (value && typeof value === 'object' && isPlainObject(value)) {
    return Object.fromEntries(Object.entries(value).map(([childKey, child]) => [childKey, models.get(model ?? '')?.fields.some(field => field.name === childKey && field.type === 'Json')
      ? child
      : denormalizeResult(child, childKey, models.get(model ?? '')?.fields.find(field => field.name === childKey && field.kind === 'object')?.type ?? model)]))
  }
  return value
}

function createDb(): PrismaClient {
  return new PrismaClient().$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query, model }: { model: string; args: unknown; query: (args: unknown) => Promise<unknown> }) {
          const result = await query(normalizeArgs(args, undefined, model))
          return denormalizeResult(result, undefined, model)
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
