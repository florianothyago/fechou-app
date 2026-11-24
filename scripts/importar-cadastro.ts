import { createInterface } from 'node:readline'
import { isDeepStrictEqual, parseArgs } from 'node:util'
import { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { PrismaCadastroImportacao } from '@/modules/catalogo/infrastructure/PrismaCadastroImportacao'
import { DomainError, ValidationError } from '@/shared/errors/domain-errors'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { withSerializableRetry } from '@/shared/serializable-retry/with-serializable-tx'
import { conferirCadastro, formatarRelatorio, gravarCadastro } from './cadastro/conferencia'
import { lerPlanilhas } from './cadastro/planilhas'

const uso = [
  'bun --no-env-file scripts/importar-cadastro.ts',
  '--salao-id ID --gestora-id ID',
  '--reguas ARQUIVO --servicos ARQUIVO --profissionais ARQUIVO [--aplicar]',
].join(' ')

function argumentos() {
  try {
    const { values } = parseArgs({
      options: {
        'salao-id': { type: 'string' },
        'gestora-id': { type: 'string' },
        reguas: { type: 'string' },
        servicos: { type: 'string' },
        profissionais: { type: 'string' },
        aplicar: { type: 'boolean' },
        help: { type: 'boolean' },
      },
    })
    return values
  } catch {
    throw new ValidationError(uso)
  }
}

function destinoBanco() {
  let url: URL
  let banco: string
  try {
    url = new URL(process.env.DATABASE_URL ?? '')
    banco = decodeURIComponent(url.pathname.slice(1))
  } catch {
    throw new ValidationError('Configure DATABASE_URL com o destino PostgreSQL autorizado.')
  }
  if (!['postgresql:', 'postgres:'].includes(url.protocol) || !/^(?:[a-z0-9.-]+|\[[a-f0-9:.]+\])$/i.test(url.hostname) ||
    !banco || /[\/\p{C}\s]/u.test(banco) || url.hash ||
    [...url.searchParams.keys()].some(key => ['host', 'hostaddr', 'port', 'dbname', 'database', 'socket'].includes(key.toLowerCase()))) {
    throw new ValidationError('DATABASE_URL deve identificar um único host e banco PostgreSQL.')
  }
  const esquemas = url.searchParams.getAll('schema')
  const esquema = esquemas[0] ?? 'public'
  if (esquemas.length > 1 || !esquema || /[\/\p{C}\s]/u.test(esquema)) {
    throw new ValidationError('DATABASE_URL deve identificar um único esquema PostgreSQL.')
  }
  const porta = Number(url.port || 5432)
  if (porta === 55434) throw new ValidationError('Destino de desenvolvimento bloqueado.')
  if (process.env.FECHOU_TEST_SLOT &&
    (process.env.FECHOU_TEST_SLOT !== '6' || url.hostname !== '127.0.0.1' || porta !== 55446 || banco !== 'fechou_e2e')) {
    throw new ValidationError('Para este ensaio, use o banco descartável do slot 6.')
  }
  return { host: `${url.hostname}:${porta}`, banco, esquema }
}

async function confirmar(destino: string) {
  console.log(`Para gravar, digite exatamente ${destino}`)
  const entrada = createInterface({ input: process.stdin, crlfDelay: Infinity, terminal: false })
  try {
    for await (const linha of entrada) return linha.trim() === destino
    return false
  } finally {
    entrada.close()
  }
}

async function main() {
  const args = argumentos()
  if (args.help) {
    console.log(uso)
    return
  }
  const { reguas, servicos, profissionais } = args
  const salonId = args['salao-id']?.trim()
  const userId = args['gestora-id']?.trim()
  if (!salonId || !userId || !reguas || !servicos || !profissionais) throw new ValidationError(uso)
  const ctx: TenantRequestContext = { salonId, userId, role: 'gestor', profissionalId: null }
  const { host, banco, esquema } = destinoBanco()
  const planilhas = await lerPlanilhas({ reguas, servicos, profissionais })

  const transacao = <T>(trabalho: (tx: Prisma.TransactionClient) => Promise<T>) => withSerializableRetry(() =>
    db.$transaction(trabalho, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 30_000 }))

  const cadastro = await transacao(tx => new PrismaCadastroImportacao(tx, ctx).ler())
  const plano = conferirCadastro(planilhas, cadastro)
  const nomeSalao = cadastro.salao.nome.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ')
  console.log(`Destino — host ${host} | banco ${banco} | esquema ${esquema} | salão ${nomeSalao} (${salonId})`)
  console.log(formatarRelatorio(plano))
  if (plano.linhas.some(linha => linha.erros.length)) throw new ValidationError('Lote bloqueado. Corrija os erros e confira novamente.')
  if (!args.aplicar) {
    console.log('\nSomente conferência. Nenhuma gravação.')
    return
  }
  if (!await confirmar(`${host}/${banco}/${esquema}/${salonId}`)) throw new ValidationError('Destino não confirmado. Nenhuma gravação.')

  const novos = await transacao(async tx => {
    const repositorio = new PrismaCadastroImportacao(tx, ctx)
    const atual = await repositorio.ler()
    if (!isDeepStrictEqual(atual, cadastro)) {
      throw new ValidationError('O cadastro mudou desde a conferência. Rode novamente para revisar.')
    }
    return gravarCadastro(tx, ctx, repositorio, plano)
  })
  console.log(`\nImportação concluída. Novos: ${novos.reguas} régua(s), ${novos.servicos} serviço(s), ${novos.profissionais} profissional(is) e ${novos.vinculos} vínculo(s).`)
}

main().catch((erro: unknown) => {
  const codigo = erro instanceof Prisma.PrismaClientKnownRequestError ? erro.code : undefined
  console.error(erro instanceof DomainError
    ? erro.message
    : `Falha ao conferir ou gravar o cadastro${codigo ? ` (${codigo})` : ''}. A gravação do lote não foi concluída.`)
  process.exitCode = 1
}).finally(() => db.$disconnect())
