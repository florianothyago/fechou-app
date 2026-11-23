import { randomUUID } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { isDeepStrictEqual } from 'node:util'
import { NextRequest } from 'next/server'
import { describe, expect, it } from 'vitest'
import { POST as login } from '@/app/api/auth/login/route'
import { verifyToken, hashPassword } from '@/lib/auth'
import { db } from '@/lib/db'
import { proxy } from '@/proxy'
import { testSlot } from '../../scripts/e2e-slot.mjs'

const profileUrl = 'http://localhost/api/auth/me'

function loginWith(email: string, senha: string) {
  return login(new Request('http://localhost/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, senha }),
  }))
}

async function sessionFor(email: string, senha: string) {
  const response = await loginWith(email, senha)
  expect(response.status).toBe(200)
  const cookie = response.headers.get('set-cookie')?.split(';')[0]
  if (!cookie) throw new Error('Login não retornou o cookie de sessão')
  return cookie
}

function checkSession(cookie: string) {
  return proxy(new NextRequest(profileUrl, { headers: { cookie } }))
}

function runRecovery(salonId: string, userId: string, flags: string[], password?: string) {
  const result = spawnSync('bun', [
    '--no-env-file', 'scripts/recuperar-gestora.ts', '--salon-id', salonId, '--user-id', userId, ...flags,
  ], { encoding: 'utf8', input: password === undefined ? '' : password + '\n', timeout: 10_000 })
  if (result.error) throw result.error
  if (password && (result.stdout.includes(password) || result.stderr.includes(password))) {
    throw new Error('O script expôs a senha na saída')
  }
  return { status: result.status, stdout: result.stdout, stderr: result.stderr }
}

describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION !== '1' || process.env.FECHOU_E2E_GUARD !== 'verified')(
  'recuperação manual de gestora no PostgreSQL descartável',
  () => {
    it('simula sem gravar, rejeita alvos indevidos e revoga apenas as sessões da gestora indicada', async () => {
      const url = new URL(process.env.DATABASE_URL!)
      expect([url.hostname, url.port, url.pathname]).toEqual([
        '127.0.0.1', String(testSlot().port), '/fechou_e2e',
      ])
      const prefix = 'recovery-' + randomUUID()
      const oldPassword = randomUUID()
      const newPassword = randomUUID()
      const senha = await hashPassword(oldPassword)
      const savedVersion = new Date(Date.now() + 60_000)
      const salons: string[] = []
      async function createSalon(suffix: string) {
        const salon = await db.salon.create({ data: { nome: 'Recuperação', slug: prefix + suffix } })
        salons.push(salon.id)
        return salon.id
      }
      function createUser(salonId: string, name: string, papel: string, sessoesValidasDesde: Date | null = null) {
        return db.usuario.create({ data: {
          email: `${prefix}-${name}@example.test`, nome: name, salonId, senha, papel, sessoesValidasDesde,
        } })
      }

      try {
        const salonId = await createSalon('-a')
        const otherSalonId = await createSalon('-b')
        const target = await createUser(salonId, 'gestora', 'gestor', savedVersion)
        const sameSalonManager = await createUser(salonId, 'gestora-do-mesmo-salao', 'gestor')
        const teammate = await createUser(salonId, 'recepcao', 'recepcionista')
        const otherManager = await createUser(otherSalonId, 'outra-gestora', 'gestor')
        const oldSession = await sessionFor(target.email, oldPassword)
        const teammateSession = await sessionFor(teammate.email, oldPassword)
        const otherSession = await sessionFor(otherManager.email, oldPassword)
        expect((await checkSession(oldSession)).status).toBe(200)

        expect(runRecovery(salonId, target.id, ['--dry-run'])).toEqual({
          status: 0, stdout: 'Simulação concluída. Gestora localizada no salão informado.\n', stderr: '',
        })
        const snapshot = () => db.usuario.findMany({ where: { salonId: { in: salons } }, orderBy: { id: 'asc' } })
        const original = [target, sameSalonManager, teammate, otherManager].sort((a, b) => a.id.localeCompare(b.id))
        expect(isDeepStrictEqual(await snapshot(), original)).toBe(true)
        expect((await checkSession(oldSession)).status).toBe(200)

        expect(runRecovery(salonId, otherManager.id, ['--apply'], newPassword).status).toBe(1)
        expect(runRecovery(salonId, teammate.id, ['--apply'], newPassword).status).toBe(1)
        expect(runRecovery(salonId, target.id, ['--apply'], oldPassword).status).toBe(1)
        expect(runRecovery(salonId, target.id, ['--apply', '--dry-run'], newPassword).status).toBe(1)
        expect(runRecovery(salonId, target.id, [], newPassword).status).toBe(1)
        expect(isDeepStrictEqual(await snapshot(), original)).toBe(true)

        expect(runRecovery(salonId, target.id, ['--apply'], newPassword)).toEqual({
          status: 0, stdout: 'Senha redefinida e sessões anteriores revogadas.\n', stderr: '',
        })
        const after = await snapshot()
        expect(isDeepStrictEqual(
          after.filter(user => user.id !== target.id), original.filter(user => user.id !== target.id),
        )).toBe(true)
        expect(after.find(user => user.id === target.id)!.sessoesValidasDesde!.getTime()).toBeGreaterThan(savedVersion.getTime())
        expect(await verifyToken(oldSession.slice(oldSession.indexOf('=') + 1))).toBeTruthy()
        expect((await checkSession(oldSession)).status).toBe(401)
        expect((await checkSession(teammateSession)).status).toBe(200)
        expect((await checkSession(otherSession)).status).toBe(200)
        expect((await loginWith(target.email, oldPassword)).status).toBe(401)
        expect((await checkSession(await sessionFor(target.email, newPassword))).status).toBe(200)
      } finally {
        await db.salon.deleteMany({ where: { id: { in: salons } } })
        await db.$disconnect()
      }
    }, 20_000)
  },
)
