import { randomUUID } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PrismaClient } from '@prisma/client'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const configPath = join(root, '.env.e2e.local')
const composeFile = join(root, 'compose.e2e.yaml')
const project = 'fechou-e2e-20261020'
const port = 55435

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

function run(command, args, env, capture = true) {
  const result = spawnSync(command, args, {
    cwd: root,
    env,
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    timeout: 120_000,
  })
  if (result.error || result.status !== 0) {
    const stderr = result.stderr?.trim() ?? ''
    throw new Error(`${command} ${args.join(' ')} failed (exit ${result.status ?? 'unknown'})${stderr ? `: ${stderr}` : ''}`)
  }
  return result.stdout?.trim() ?? ''
}

function loadLocalE2ECredentials() {
  assert(existsSync(configPath), 'Missing .env.e2e.local; run npm run db:e2e:up first.')
  const entries = readFileSync(configPath, 'utf8').split(/\r?\n/).filter(Boolean)
  const values = Object.fromEntries(entries.map(line => {
    const match = line.match(/^(FECHOU_E2E_DB_PASSWORD|FECHOU_E2E_JWT_SECRET)=([A-Za-z0-9_-]{24,})$/)
    assert(match, 'Invalid .env.e2e.local entry.')
    return [match[1], match[2]]
  }))
  assert(values.FECHOU_E2E_DB_PASSWORD && values.FECHOU_E2E_JWT_SECRET, 'Incomplete local E2E credentials.')
  return values
}

function verifyDisposableContainer(env) {
  const composeArgs = ['compose', '--project-name', project, '--env-file', configPath, '-f', composeFile]
  const id = run('docker', [...composeArgs, 'ps', '-q', 'postgres'], env, true)
  assert(/^[a-f0-9]{12,64}$/.test(id), 'Expected exactly one disposable E2E PostgreSQL container.')
  const inspect = JSON.parse(run('docker', ['inspect', '--format', '{{json .}}', id], env, true))
  const labels = inspect.Config.Labels ?? {}
  assert(
    labels['com.docker.compose.project'] === project
      && labels['io.fechou.disposable'] === 'true'
      && labels['io.fechou.e2e'] === 'true',
    'Container is not the disposable E2E PostgreSQL instance.',
  )
  const bindings = inspect.NetworkSettings?.Ports?.['5432/tcp']
  assert(
    bindings?.length === 1 && bindings[0].HostIp === '127.0.0.1' && bindings[0].HostPort === String(port),
    'Unexpected PostgreSQL host/port binding.',
  )
  return id
}

async function collectScopedSnapshot(client, salonId) {
  const [
    salons,
    users,
    professionals,
    services,
    customers,
    appointments,
    payments,
    commissions,
    beneficiaries,
    balances,
    ledgerRows,
    outboxRows,
    receiptRows,
  ] = await Promise.all([
    client.salon.count({ where: { id: salonId } }),
    client.usuario.count({ where: { salonId } }),
    client.profissional.count({ where: { salonId } }),
    client.servico.count({ where: { salonId } }),
    client.cliente.count({ where: { salonId } }),
    client.agendamento.count({ where: { salonId } }),
    client.pagamento.findMany({
      where: { agendamento: { salonId } },
      select: { id: true, valorServicos: true, valorGorjeta: true, valorTotal: true },
      orderBy: { id: 'asc' },
    }),
    client.comissao.findMany({
      where: { agendamento: { salonId } },
      select: { id: true, valorItem: true },
      orderBy: { id: 'asc' },
    }),
    client.comissaoBeneficiario.findMany({
      where: { comissao: { agendamento: { salonId } } },
      select: { id: true, tipo: true, valor: true },
      orderBy: { id: 'asc' },
    }),
    client.saldoProfissional.findMany({
      where: { salonId },
      select: { profissionalId: true, saldoAPagar: true },
      orderBy: { profissionalId: 'asc' },
    }),
    client.ledger.findMany({
      where: { salonId },
      select: { id: true, tipoMovimento: true, valor: true },
      orderBy: { id: 'asc' },
    }),
    client.domainEventOutbox.findMany({
      where: { salonId },
      select: { eventId: true, eventType: true, aggregateId: true, payload: true },
      orderBy: { eventId: 'asc' },
    }),
    client.idempotentOperation.findMany({
      where: { salonId },
      select: { operationScope: true, operationId: true, requestFingerprint: true, result: true },
      orderBy: { operationId: 'asc' },
    }),
  ])

  const toCents = value => Math.round(Number(value) * 100)

  return {
    counts: {
      salons,
      users,
      professionals,
      services,
      customers,
      appointments,
      payments: payments.length,
      commissions: commissions.length,
      beneficiaries: beneficiaries.length,
      balances: balances.length,
      ledger: ledgerRows.length,
      outbox: outboxRows.length,
      receipts: receiptRows.length,
    },
    invariants: {
      paymentServicesCents: payments.reduce((acc, row) => acc + toCents(row.valorServicos), 0),
      paymentTipsCents: payments.reduce((acc, row) => acc + toCents(row.valorGorjeta), 0),
      paymentTotalCents: payments.reduce((acc, row) => acc + toCents(row.valorTotal), 0),
      commissionItemCents: commissions.reduce((acc, row) => acc + toCents(row.valorItem), 0),
      beneficiarySplitCents: beneficiaries.reduce((acc, row) => acc + toCents(row.valor), 0),
      balancePayableCents: balances.reduce((acc, row) => acc + toCents(row.saldoAPagar), 0),
      ledgerNetCents: ledgerRows.reduce((acc, row) => acc + toCents(row.valor), 0),
      outboxEvents: outboxRows.map(row => ({
        eventId: row.eventId,
        eventType: row.eventType,
        aggregateId: row.aggregateId,
        payload: row.payload,
      })),
      receipts: receiptRows.map(row => ({
        operationScope: row.operationScope,
        operationId: row.operationId,
        requestFingerprint: row.requestFingerprint,
        result: row.result,
      })),
    },
  }
}

async function seedRehearsalFixture(client, runId) {
  const salonId = `bkp-salon-${runId}`
  const userId = `bkp-user-${runId}`
  const profId = `bkp-prof-${runId}`
  const servicoId = `bkp-srv-${runId}`
  const clienteId = `bkp-cli-${runId}`
  const agendamentoId = `bkp-ag-${runId}`
  const pagamentoId = `bkp-pag-${runId}`
  const comissaoId = `bkp-com-${runId}`
  const operationScope = 'financeiro.fechar'
  const operationId = `fechar:${agendamentoId}`

  await client.salon.create({
    data: {
      id: salonId,
      nome: `Salao Rehearsal ${runId}`,
      slug: `salao-rehearsal-${runId}`,
    },
  })

  await client.usuario.create({
    data: {
      id: userId,
      nome: 'Gestora Rehearsal',
      email: `rehearsal-${runId}@fechou.local`,
      senha: 'rehearsal-hash-not-a-real-secret',
      salonId,
    },
  })

  await client.profissional.create({
    data: {
      id: profId,
      nome: 'Profissional Rehearsal',
      tipoVinculo: 'comissionada',
      geraFinanceiro: true,
      ativo: true,
      salonId,
    },
  })

  await client.servico.create({
    data: {
      id: servicoId,
      nome: 'Corte Rehearsal',
      precoBase: 200,
      duracaoMinutos: 60,
      salonId,
    },
  })

  await client.cliente.create({
    data: {
      id: clienteId,
      nome: 'Cliente Rehearsal',
      telefone: '11999990000',
      salonId,
    },
  })

  await client.agendamento.create({
    data: {
      id: agendamentoId,
      salonId,
      clienteId,
      profissionalId: profId,
      servicoId,
      dataHora: new Date('2026-10-27T14:00:00.000Z'),
      duracaoMinutos: 60,
      status: 'finalizado',
    },
  })

  await client.pagamento.create({
    data: {
      id: pagamentoId,
      agendamentoId,
      valorServicos: 200,
      valorGorjeta: 30,
      valorTotal: 230,
      formaPagamento: 'pix',
      dataPagamento: new Date('2026-10-27T15:00:00.000Z'),
    },
  })

  await client.comissao.create({
    data: {
      id: comissaoId,
      agendamentoId,
      itemTipo: 'servico',
      itemId: servicoId,
      reguaNome: 'Padrao',
      valorItem: 200,
      beneficiarios: {
        create: [
          {
            id: `bkp-ben-sal-${runId}`,
            tipo: 'salao',
            valor: 100,
          },
          {
            id: `bkp-ben-exe-${runId}`,
            tipo: 'executor',
            profissionalId: profId,
            valor: 130,
          },
        ],
      },
    },
  })

  await client.saldoProfissional.create({
    data: {
      salonId,
      profissionalId: profId,
      saldoAPagar: 130,
    },
  })

  await client.ledger.createMany({
    data: [
      {
        id: `bkp-led-rec-${runId}`,
        salonId,
        agendamentoId,
        tipoMovimento: 'receita',
        valor: 230,
        descricao: 'Receita atendimento rehearsal',
      },
      {
        id: `bkp-led-com-${runId}`,
        salonId,
        agendamentoId,
        profissionalId: profId,
        tipoMovimento: 'comissao',
        valor: 130,
        descricao: 'Comissao rehearsal',
      },
    ],
  })

  await client.idempotentOperation.create({
    data: {
      salonId,
      operationScope,
      operationId,
      actorId: `user:${userId}`,
      requestFingerprint: `fp-${runId}`,
      result: {
        agendamentoId,
        valorServicosCents: 20000,
        valorGorjetaCents: 3000,
        valorTotalCents: 23000,
      },
    },
  })

  await client.domainEventOutbox.create({
    data: {
      eventId: `bkp-evt-${runId}`,
      eventType: 'atendimento.concluido',
      schemaVersion: 1,
      salonId,
      aggregateType: 'agendamento',
      aggregateId: agendamentoId,
      operationScope,
      operationId,
      eventIndex: 0,
      occurredAt: new Date('2026-10-27T15:00:00.000Z'),
      payload: {
        agendamentoId,
        valorServicosCents: 20000,
        valorGorjetaCents: 3000,
        valorTotalCents: 23000,
      },
    },
  })

  return { salonId }
}

async function cleanupRehearsalFixture(client, salonId) {
  await client.domainEventOutbox.deleteMany({ where: { salonId } })
  await client.idempotentOperation.deleteMany({ where: { salonId } })
  await client.ledger.deleteMany({ where: { salonId } })
  await client.saldoProfissional.deleteMany({ where: { salonId } })
  await client.comissaoBeneficiario.deleteMany({ where: { comissao: { agendamento: { salonId } } } })
  await client.comissao.deleteMany({ where: { agendamento: { salonId } } })
  await client.pagamento.deleteMany({ where: { agendamento: { salonId } } })
  await client.agendamento.deleteMany({ where: { salonId } })
  await client.cliente.deleteMany({ where: { salonId } })
  await client.servico.deleteMany({ where: { salonId } })
  await client.profissional.deleteMany({ where: { salonId } })
  await client.usuario.deleteMany({ where: { salonId } })
  await client.salon.deleteMany({ where: { id: salonId } })
}

async function main() {
  const credentials = loadLocalE2ECredentials()
  const env = { ...process.env, ...credentials }
  const containerId = verifyDisposableContainer(env)
  const runId = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`
  const targetDb = `fechou_restore_${runId.replace(/[^a-z0-9]/gi, '_').toLowerCase()}`
  const containerDumpPath = `/tmp/fechou-backup-${runId}.dump`

  assert(targetDb !== 'fechou_e2e', 'Restore target database must never be the source database.')

  const sourceUrl = `postgresql://fechou_e2e:${credentials.FECHOU_E2E_DB_PASSWORD}@127.0.0.1:${port}/fechou_e2e?schema=public`
  const targetUrl = `postgresql://fechou_e2e:${credentials.FECHOU_E2E_DB_PASSWORD}@127.0.0.1:${port}/${targetDb}?schema=public`

  const sourceClient = new PrismaClient({ datasources: { db: { url: sourceUrl } } })
  let targetClient = null
  let salonId = null

  try {
    const seeded = await seedRehearsalFixture(sourceClient, runId)
    salonId = seeded.salonId

    const beforeSnapshot = await collectScopedSnapshot(sourceClient, salonId)

    const dumpStartedAt = performance.now()
    run('docker', [
      'exec',
      containerId,
      'pg_dump',
      '-U',
      'fechou_e2e',
      '-d',
      'fechou_e2e',
      '--format=custom',
      '--no-owner',
      '--no-privileges',
      '--file',
      containerDumpPath,
    ], env, true)
    const dumpMs = Math.round(performance.now() - dumpStartedAt)

    run('docker', [
      'exec',
      containerId,
      'psql',
      '-X',
      '-U',
      'fechou_e2e',
      '-d',
      'postgres',
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      `CREATE DATABASE "${targetDb}"`,
    ], env, true)

    const restoreStartedAt = performance.now()
    run('docker', [
      'exec',
      containerId,
      'pg_restore',
      '-U',
      'fechou_e2e',
      '-d',
      targetDb,
      '--no-owner',
      '--no-privileges',
      '--exit-on-error',
      containerDumpPath,
    ], env, true)
    const restoreMs = Math.round(performance.now() - restoreStartedAt)

    targetClient = new PrismaClient({ datasources: { db: { url: targetUrl } } })
    const [targetIdentity] = await targetClient.$queryRaw`
      select current_database() as database, current_schema() as schema, current_setting('server_version_num') as version
    `
    assert(targetIdentity.database === targetDb && targetIdentity.database !== 'fechou_e2e', 'Target DB identity check failed.')

    const restoredSnapshot = await collectScopedSnapshot(targetClient, salonId)
    const sourceStillIntact = await collectScopedSnapshot(sourceClient, salonId)

    assert(
      JSON.stringify(restoredSnapshot) === JSON.stringify(beforeSnapshot),
      'Restored snapshot does not match source snapshot.',
    )
    assert(
      JSON.stringify(sourceStillIntact) === JSON.stringify(beforeSnapshot),
      'Source database was altered during restore rehearsal.',
    )

    const summary = {
      status: 'ok',
      executedAt: new Date().toISOString(),
      runId,
      container: containerId.slice(0, 12),
      postgresVersionNum: targetIdentity.version,
      sourceTarget: '127.0.0.1:55435/fechou_e2e',
      restoreTarget: `127.0.0.1:55435/${targetDb}`,
      sourcePreserved: true,
      timingsMs: {
        pgDumpMs: dumpMs,
        pgRestoreMs: restoreMs,
        totalRecoveryMs: dumpMs + restoreMs,
      },
      counts: restoredSnapshot.counts,
      invariantsMatch: true,
      monetaryInvariantsCents: {
        paymentServicesCents: restoredSnapshot.invariants.paymentServicesCents,
        paymentTipsCents: restoredSnapshot.invariants.paymentTipsCents,
        paymentTotalCents: restoredSnapshot.invariants.paymentTotalCents,
        commissionItemCents: restoredSnapshot.invariants.commissionItemCents,
        beneficiarySplitCents: restoredSnapshot.invariants.beneficiarySplitCents,
        balancePayableCents: restoredSnapshot.invariants.balancePayableCents,
        ledgerNetCents: restoredSnapshot.invariants.ledgerNetCents,
      },
    }

    console.log(JSON.stringify(summary, null, 2))
  } finally {
    if (targetClient) {
      await targetClient.$disconnect().catch(() => {})
    }
    try {
      run('docker', [
        'exec',
        containerId,
        'psql',
        '-X',
        '-U',
        'fechou_e2e',
        '-d',
        'postgres',
        '-c',
        `DROP DATABASE IF EXISTS "${targetDb}" WITH (FORCE)`,
      ], env, true)
    } catch {
      // ignore cleanup error
    }
    try {
      run('docker', ['exec', containerId, 'rm', '-f', containerDumpPath], env, true)
    } catch {
      // ignore cleanup error
    }
    if (salonId) {
      await cleanupRehearsalFixture(sourceClient, salonId).catch(() => {})
    }
    await sourceClient.$disconnect().catch(() => {})
  }
}

await main()
