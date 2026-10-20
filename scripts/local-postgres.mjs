import { randomBytes } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PrismaClient } from '@prisma/client'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const configPath = join(root, '.env.integration.local')
const action = process.argv[2]
const actions = new Set(['up', 'verify', 'status', 'migrate', 'test', 'test-ci', 'stop', 'suite', 'build', 'worker-check'])

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

function run(command, args, env, capture = false) {
  const result = spawnSync(command, args, {
    cwd: root,
    env,
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    timeout: command === 'docker' ? 120_000 : 180_000,
  })
  if (result.error || result.status !== 0) {
    // Do not echo resolved connection strings or captured container configuration.
    throw new Error(`${command} ${args[0]} failed (exit ${result.status ?? 'unknown'})`)
  }
  return result.stdout?.trim() ?? ''
}

function configuration() {
  if (!existsSync(configPath)) {
    assert(action === 'up', 'Run npm run db:integration:up first.')
    writeFileSync(configPath, [
      `FECHOU_TEST_DB_PASSWORD=${randomBytes(24).toString('hex')}`,
      `FECHOU_TEST_JWT_SECRET=${randomBytes(32).toString('hex')}`,
      '',
    ].join('\n'), { mode: 0o600, flag: 'wx' })
    console.log('Created ignored local configuration with random credentials.')
  }
  const values = Object.fromEntries(readFileSync(configPath, 'utf8').split(/\r?\n/)
    .filter(line => line && !line.trimStart().startsWith('#'))
    .map(line => {
      const match = line.match(/^(FECHOU_TEST_DB_PASSWORD|FECHOU_TEST_JWT_SECRET)=([A-Za-z0-9_-]{24,})$/)
      assert(match, 'Invalid local configuration; use unquoted local alphanumeric secrets.')
      return [match[1], match[2]]
    }))
  assert(values.FECHOU_TEST_DB_PASSWORD && values.FECHOU_TEST_JWT_SECRET, 'Missing local credentials.')
  const url = `postgresql://fechou_waves:${values.FECHOU_TEST_DB_PASSWORD}@127.0.0.1:55434/fechou_waves?schema=public`
  // Explicit values override shell variables and Prisma's remote .env defaults.
  return {
    ...process.env,
    ...values,
    DATABASE_URL: url,
    DIRECT_URL: url,
    JWT_SECRET: values.FECHOU_TEST_JWT_SECRET,
    NODE_ENV: 'test',
    RUN_POSTGRES_INTEGRATION: '1',
    PGCONNECT_TIMEOUT: '5',
  }
}

const composeArgs = ['compose', '--project-name', 'fechou-waves-20261019', '--env-file', configPath, '-f', join(root, 'compose.yaml')]
const compose = (args, env, capture = false) => run('docker', [...composeArgs, ...args], env, capture)

async function verify(env) {
  for (const key of ['DATABASE_URL', 'DIRECT_URL']) {
    const url = new URL(env[key])
    assert(url.hostname === '127.0.0.1' && url.port === '55434' && url.pathname === '/fechou_waves'
      && url.username === 'fechou_waves' && url.searchParams.get('schema') === 'public', 'Unsafe integration target.')
  }
  const id = compose(['ps', '-q', 'postgres'], env, true)
  assert(/^[a-f0-9]{12,64}$/.test(id), 'Expected exactly one Fechou PostgreSQL container.')
  const inspect = JSON.parse(run('docker', ['inspect', '--format', '{{json .}}', id], env, true))
  assert(inspect.Config.Labels['com.docker.compose.project'] === 'fechou-waves-20261019'
    && inspect.Config.Labels['com.docker.compose.service'] === 'postgres'
    && inspect.Config.Labels['io.fechou.disposable'] === 'true', 'Container identity mismatch.')
  assert(inspect.State.Running && inspect.State.Health?.Status === 'healthy', 'PostgreSQL is not healthy.')
  const ports = inspect.NetworkSettings.Ports['5432/tcp']
  assert(ports?.length === 1 && ports[0].HostIp === '127.0.0.1' && ports[0].HostPort === '55434', 'Unexpected port binding.')

  // Match the instance reached over TCP with the verified container's instance.
  const systemId = run('docker', ['exec', id, 'psql', '-X', '-U', 'fechou_waves', '-d', 'fechou_waves', '-At',
    '-c', 'select system_identifier::text from pg_control_system()'], env, true)
  const client = new PrismaClient({ datasources: { db: { url: env.DATABASE_URL } } })
  try {
    const [identity] = await client.$queryRaw`
      select current_database() as database, current_user as username,
             current_schema() as schema, current_setting('server_version_num') as version,
             system_identifier::text as system_id from pg_control_system()
    `
    assert(identity.database === 'fechou_waves' && identity.username === 'fechou_waves'
      && identity.schema === 'public' && identity.version.startsWith('16')
      && identity.system_id === systemId, 'SQL connection does not match the disposable Fechou instance.')
    console.log(`Verified: 127.0.0.1:55434/fechou_waves, schema public, PostgreSQL ${identity.version}, container ${id.slice(0, 12)}.`)
  } finally {
    await client.$disconnect()
  }
}

async function testCI() {
  assert(process.env.CI === 'true' && process.env.GITHUB_ACTIONS === 'true', 'CI integration command is restricted to GitHub Actions.')
  for (const key of ['DATABASE_URL', 'DIRECT_URL']) {
    const url = new URL(process.env[key] ?? '')
    assert(url.protocol === 'postgresql:' && url.hostname === '127.0.0.1' && url.port === '5432'
      && url.pathname === '/fechou' && url.username === 'fechou', 'Unexpected GitHub Actions PostgreSQL target.')
  }
  const env = { ...process.env, RUN_POSTGRES_INTEGRATION: '1', NODE_ENV: 'test' }
  const client = new PrismaClient({ datasources: { db: { url: env.DATABASE_URL } } })
  try {
    const [identity] = await client.$queryRaw`
      select current_database() as database, current_user as username,
             current_setting('server_version_num') as version
    `
    assert(identity.database === 'fechou' && identity.username === 'fechou' && identity.version.startsWith('16'), 'CI database identity mismatch.')
  } finally {
    await client.$disconnect()
  }
  run(join(root, 'node_modules/.bin/vitest'), ['run', 'tests/integration'], env)
}

try {
  assert(actions.has(action), 'Usage: node scripts/local-postgres.mjs up|verify|status|migrate|test|test-ci|stop')
  if (action === 'test-ci') {
    await testCI()
    process.exit(0)
  }
  const env = configuration()
  compose(['config', '--quiet'], env)
  if (action === 'up') {
    compose(['up', '-d', '--wait', 'postgres'], env)
    await verify(env)
  } else if (action === 'stop') {
    compose(['stop', 'postgres'], env)
  } else {
    await verify(env)
    if (action === 'status' || action === 'migrate') {
      run(join(root, 'node_modules/.bin/prisma'), ['migrate', action === 'migrate' ? 'deploy' : 'status'], env)
    }
    if (action === 'build') {
      run('npm', ['run', 'build'], env)
    }
    if (action === 'worker-check') {
      run('npm', ['run', 'worker:communication:check'], { ...env, FECHOU_WEBHOOK_DELIVERY_ENABLED: 'false' })
    }
    if (action === 'suite') {
      run(join(root, 'node_modules/.bin/vitest'), ['run'], env)
    }
    if (action === 'test') {
      run(join(root, 'node_modules/.bin/vitest'), ['run', 'tests/integration'], env)
    }
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
