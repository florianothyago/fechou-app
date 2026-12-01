import { randomBytes, randomUUID } from 'node:crypto'
import { spawn, spawnSync } from 'node:child_process'
import { createServer } from 'node:net'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PrismaClient } from '@prisma/client'
import { testSlot } from './e2e-slot.mjs'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const configPath = join(root, '.env.e2e.local')
const composeFile = join(root, 'compose.e2e.yaml')
const { slot, project, volume, port, appPort } = testSlot()
const action = process.argv[2]
const actions = new Set(['up', 'verify', 'migrate', 'test', 'integration', 'ui', 'serve', 'down'])

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

function run(command, args, env, capture = false) {
  const result = spawnSync(command, args, {
    cwd: root,
    env,
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    timeout: command === 'docker' ? 120_000 : 600_000,
  })
  if (result.error || result.status !== 0) {
    throw new Error(`${command} ${args[0]} failed (exit ${result.status ?? 'unknown'})`)
  }
  return result.stdout?.trim() ?? ''
}

function loadEnvironment(create = false) {
  if (!existsSync(configPath)) {
    assert(create, 'Run npm run db:e2e:up first; no local E2E credentials were found.')
    writeFileSync(configPath, [
      `FECHOU_E2E_DB_PASSWORD=${randomBytes(24).toString('hex')}`,
      `FECHOU_E2E_JWT_SECRET=${randomBytes(32).toString('hex')}`,
      '',
    ].join('\n'), { mode: 0o600, flag: 'wx' })
    console.log('Created ignored E2E configuration with random credentials.')
  }

  const entries = readFileSync(configPath, 'utf8').split(/\r?\n/).filter(Boolean)
  const values = Object.fromEntries(entries.map(line => {
    const match = line.match(/^(FECHOU_E2E_DB_PASSWORD|FECHOU_E2E_JWT_SECRET)=([A-Za-z0-9_-]{24,})$/)
    assert(match, 'Invalid E2E configuration; expected only generated local credentials.')
    return [match[1], match[2]]
  }))
  assert(entries.length === 2 && values.FECHOU_E2E_DB_PASSWORD && values.FECHOU_E2E_JWT_SECRET,
    'Incomplete E2E local configuration.')

  const url = `postgresql://fechou_e2e:${values.FECHOU_E2E_DB_PASSWORD}@127.0.0.1:${port}/fechou_e2e?schema=public`
  return {
    ...process.env,
    ...values,
    FECHOU_E2E_PORT: String(port),
    FECHOU_E2E_VOLUME: volume,
    DATABASE_URL: url,
    DIRECT_URL: url,
    JWT_SECRET: values.FECHOU_E2E_JWT_SECRET,
    FECHOU_E2E_GUARD: 'verified',
    FECHOU_E2E_RUN_ID: `${Date.now().toString(36)}-${randomUUID().slice(0, 8)}`,
    FECHOU_WEBHOOK_DELIVERY_ENABLED: 'false',
    APP_URL: `http://127.0.0.1:${appPort}`,
    NODE_ENV: 'test',
    PGCONNECT_TIMEOUT: '5',
  }
}

const composeArgs = ['compose', '--project-name', project, '--env-file', configPath, '-f', composeFile, ...(slot ? ['-f', join(root, 'compose.e2e-slot.yaml')] : [])]
const compose = (args, env, capture = false) => run('docker', [...composeArgs, ...args], env, capture)

async function assertPortFree(hostPort) {
  await new Promise((resolve, reject) => {
    const server = createServer()
    server.once('error', () => reject(new Error(`Port ${hostPort} is occupied; no process was stopped.`)))
    server.listen(hostPort, '127.0.0.1', () => server.close(error => error ? reject(error) : resolve()))
  })
}

async function verify(env) {
  for (const key of ['DATABASE_URL', 'DIRECT_URL']) {
    const url = new URL(env[key])
    assert(url.protocol === 'postgresql:' && url.hostname === '127.0.0.1'
      && url.port === String(port) && url.pathname === '/fechou_e2e'
      && url.username === 'fechou_e2e' && url.searchParams.get('schema') === 'public',
    'Unsafe E2E database target.')
  }

  const id = compose(['ps', '-q', 'postgres'], env, true)
  assert(/^[a-f0-9]{12,64}$/.test(id), 'Expected exactly one E2E PostgreSQL container.')
  const inspect = JSON.parse(run('docker', ['inspect', '--format', '{{json .}}', id], env, true))
  const labels = inspect.Config.Labels
  assert(labels['com.docker.compose.project'] === project
    && labels['com.docker.compose.service'] === 'postgres'
    && labels['io.fechou.disposable'] === 'true'
    && labels['io.fechou.e2e'] === 'true', 'E2E container identity mismatch.')
  assert(inspect.Config.Image === 'postgres:16.15-alpine'
    && inspect.State.Running && inspect.State.Health?.Status === 'healthy',
  'E2E PostgreSQL is not the expected healthy PostgreSQL 16 container.')
  const bindings = inspect.NetworkSettings.Ports['5432/tcp']
  assert(bindings?.length === 1 && bindings[0].HostIp === '127.0.0.1'
    && bindings[0].HostPort === String(port), 'Unexpected E2E PostgreSQL binding.')

  const containerId = id
  const clusterId = run('docker', ['exec', containerId, 'psql', '-X', '-U', 'fechou_e2e', '-d', 'fechou_e2e', '-At',
    '-c', 'select system_identifier::text from pg_control_system()'], env, true)
  const client = new PrismaClient({ datasources: { db: { url: env.DATABASE_URL } } })
  try {
    const [identity] = await client.$queryRaw`
      select current_database() as database, current_user as username,
        current_schema() as schema, current_setting('server_version_num') as version,
        system_identifier::text as system_id from pg_control_system()
    `
    assert(identity.database === 'fechou_e2e' && identity.username === 'fechou_e2e'
      && identity.schema === 'public' && identity.version.startsWith('16')
      && identity.system_id === clusterId, 'SQL connection does not match the verified E2E container.')
    console.log(`Verified E2E target: 127.0.0.1:${port}/fechou_e2e, PostgreSQL ${identity.version}, container ${id.slice(0, 12)}.`)
  } finally {
    await client.$disconnect()
  }
}

function appEnvironment(env) {
  return {
    ...env,
    NODE_ENV: 'production',
    PORT: String(appPort),
    HOSTNAME: '127.0.0.1',
    NEXT_TELEMETRY_DISABLED: '1',
    // O healthcheck de produção exige o Storage configurado. Valores fictícios, que
    // sobrepõem qualquer .env local, impedem o E2E de alcançar um bucket real.
    SUPABASE_URL: 'http://127.0.0.1:9',
    SUPABASE_SERVICE_ROLE_KEY: 'e2e-sem-storage-real',
  }
}

async function startServer(env) {
  await verify(env)
  await assertPortFree(appPort)
  const child = spawn(process.execPath, [join(root, '.next/standalone/server.js')], {
    cwd: root,
    env: appEnvironment(env),
    stdio: 'inherit',
  })
  const forward = signal => child.kill(signal)
  process.on('SIGINT', forward)
  process.on('SIGTERM', forward)
  child.on('exit', code => process.exit(code ?? 1))
}

try {
  assert(actions.has(action), 'Usage: e2e-postgres.mjs up|verify|migrate|test|integration|ui|serve')
  assert(action !== 'down' || slot > 0, 'O slot 0 nunca pode ser removido por este comando.')
  const env = loadEnvironment(action === 'up')
  compose(['config', '--quiet'], env)

  if (action === 'down') {
    const labels = JSON.parse(run('docker', ['volume', 'inspect', volume, '--format', '{{json .Labels}}'], env, true))
    assert(labels['io.fechou.disposable'] === 'true' && labels['com.docker.compose.project'] === project, 'Identidade do volume não confere; nada foi removido.')
    const id = compose(['ps', '-aq', 'postgres'], env, true)
    if (id) {
      const container = JSON.parse(run('docker', ['inspect', '--format', '{{json .Config.Labels}}', id], env, true))
      assert(container['io.fechou.disposable'] === 'true' && container['com.docker.compose.project'] === project, 'Identidade do container não confere; nada foi removido.')
    }
    compose(['down', '-v'], env)
  } else if (action === 'up') {
    const existing = compose(['ps', '-q', 'postgres'], env, true)
    if (!existing) {
      await assertPortFree(port)
      compose(['up', '-d', '--wait', 'postgres'], env)
    }
    await verify(env)
  } else {
    await verify(env)
    if (action === 'verify') process.exit(0)
    if (action === 'integration') {
      // Check alignment without applying migrations or touching the development/demo database.
      run(join(root, 'node_modules/.bin/prisma'), ['migrate', 'status'], env)
      run(join(root, 'node_modules/.bin/vitest'), ['run', 'tests/integration', ...process.argv.slice(3)], {
        ...env, RUN_POSTGRES_INTEGRATION: '1',
      })
    }
    if (action === 'migrate') {
      run(join(root, 'node_modules/.bin/prisma'), ['migrate', 'deploy'], env)
    }
    if (action === 'test' || action === 'ui') {
      run(join(root, 'node_modules/.bin/prisma'), ['migrate', 'deploy'], env)
      run('npm', ['run', 'build'], appEnvironment(env))
      const cli = join(root, 'node_modules/@playwright/test/cli.js')
      run(process.execPath, [cli, 'test', ...(action === 'ui' ? ['--ui'] : [])], env)
    }
    if (action === 'serve') await startServer(env)
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
