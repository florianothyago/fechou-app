import { parseArgs } from 'node:util'
import { Prisma } from '@prisma/client'
import { db } from '../src/lib/db'
import { recuperarGestora } from '../src/modules/identidade/infrastructure/recuperarGestora'
import { ConflictError, NotFoundError, ValidationError } from '../src/shared/errors/domain-errors'

const uso = 'Uso: bun --no-env-file scripts/recuperar-gestora.ts --salon-id ID --user-id ID (--dry-run | --apply)'

async function lerSenha(): Promise<string> {
  if (process.stdin.isTTY) throw new ValidationError('Forneça a senha pela entrada padrão com leitura oculta.')
  const partes: Buffer[] = []
  let bytes = 0
  for await (const parte of process.stdin) {
    const buffer = Buffer.from(parte)
    bytes += buffer.length
    if (bytes > 74) throw new ValidationError('Forneça uma única senha de até 72 bytes.')
    partes.push(buffer)
  }
  const senha = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(Buffer.concat(partes))
    .replace(/\r?\n$/, '')
  if (/[\r\n\0]/.test(senha)) throw new ValidationError('Forneça uma única senha, sem quebras de linha.')
  if (senha.includes('\uFEFF')) throw new ValidationError('Forneça uma senha sem marcador BOM.', 'INVALID_PASSWORD_INPUT')
  return senha
}

function codigoDoBanco(error: unknown) {
  const codigo = error instanceof Prisma.PrismaClientKnownRequestError
    ? error.code
    : error instanceof Prisma.PrismaClientInitializationError ? error.errorCode : undefined
  return codigo && /^P\d{4}$/.test(codigo) ? codigo : 'RECOVERY_ERROR'
}

async function main() {
  let values
  try {
    ({ values } = parseArgs({
      options: {
        'salon-id': { type: 'string' },
        'user-id': { type: 'string' },
        'dry-run': { type: 'boolean' },
        apply: { type: 'boolean' },
      },
    }))
  } catch {
    throw new ValidationError(uso)
  }
  const salonId = values['salon-id']?.trim()
  const userId = values['user-id']?.trim()
  const dryRun = Boolean(values['dry-run'])
  if (!salonId || !userId || dryRun === Boolean(values.apply)) throw new ValidationError(uso)
  if (!process.env.DATABASE_URL?.trim()) throw new ValidationError('Configure DATABASE_URL para o banco autorizado.')

  try {
    const simulacao = await recuperarGestora(salonId, userId, dryRun ? { dryRun } : { dryRun, lerSenha })
    console.log(simulacao
      ? `Simulação concluída. ${JSON.stringify(simulacao)}`
      : 'Senha redefinida e sessões anteriores revogadas.')
  } finally {
    try {
      await db.$disconnect()
    } catch (error) {
      console.warn(`[${codigoDoBanco(error)}] Falha ao encerrar a conexão com o banco.`)
    }
  }
}

main().catch(error => {
  const erroOperacional = error instanceof ValidationError || error instanceof ConflictError || error instanceof NotFoundError
  console.error(erroOperacional
    ? `[${error.code}] ${error.message}`
    : `[${codigoDoBanco(error)}] Falha ao executar a recuperação. Confira o estado antes de repetir.`)
  process.exitCode = 1
})
