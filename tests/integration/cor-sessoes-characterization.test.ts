import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { hashPassword, verifyToken } from '@/lib/auth'
import { POST as login } from '@/app/api/auth/login/route'
import { POST as resetLink } from '@/app/api/profissionais/redefinir-senha/route'
import { POST as acceptReset } from '@/app/api/auth/aceitar-convite/route'
import { GET as me } from '@/app/api/auth/me/route'
import { proxy } from '@/proxy'
import { cleanupSalon, financialFixture, professionalActorFixture } from '../helpers/postgres-fixtures'

const salons: string[] = []
const password = 'COR04-local-inicial-2026!'
const nextPassword = 'COR04-local-alterada-2026!'
function bodyRequest(path: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(`http://localhost${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) })
}
function tokenOf(response: Response) {
  const token = response.headers.get('set-cookie')?.match(/fechou-session=([^;]+)/)?.[1]
  expect(token).toBeTruthy()
  return token!
}
async function fixture() {
  const f = await financialFixture(); salons.push(f.salon.id)
  const actor = await professionalActorFixture(f.salon.id, f.profissional.id)
  await db.usuario.update({ where: { id: actor.user.id }, data: { senha: await hashPassword(password) } })
  return { ...f, actor }
}
async function createReset(f: Awaited<ReturnType<typeof fixture>>) {
  const response = await resetLink(bodyRequest('/api/profissionais/redefinir-senha', { usuarioId: f.actor.user.id }, {
    'x-salon-id': f.salon.id, 'x-user-id': f.manager.id, 'x-user-role': 'gestor',
  }))
  expect(response.status).toBe(201)
  return new URL((await response.json()).conviteUrl, 'http://localhost').searchParams.get('token')!
}
async function authenticatedMe(token: string) {
  const incoming = new NextRequest('http://localhost/api/auth/me', { headers: { cookie: `fechou-session=${token}` } })
  const gate = await proxy(incoming)
  if (gate.headers.get('x-middleware-next') !== '1') return gate
  const forwarded = new Headers()
  for (const name of ['x-salon-id', 'x-user-id', 'x-user-role', 'x-user-email', 'x-profissional-id']) {
    const value = gate.headers.get(`x-middleware-request-${name}`)
    if (value) forwarded.set(name, value)
  }
  return me(new Request(incoming.url, { headers: forwarded }))
}

describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION !== '1')('COR-04 characterization: login e redefinição reais', () => {
  afterEach(() => vi.useRealTimers())
  afterAll(async () => { for (const id of salons) await cleanupSalon(id); await db.$disconnect() })

  it('AUT-01 observed baseline: duas sessões emitidas no mesmo segundo permanecem aceitas após a troca', async () => {
    const f = await fixture()
    vi.useFakeTimers({ toFake: ['Date'] })
    const second = new Date('2026-11-06T12:00:00.000Z').getTime()
    vi.setSystemTime(second + 100)
    const before = await login(bodyRequest('/api/auth/login', { email: f.actor.user.email, senha: password }))
    expect(before.status).toBe(200)
    const oldToken = tokenOf(before)
    const resetToken = await createReset(f)
    vi.setSystemTime(second + 900)
    const changed = await acceptReset(bodyRequest('/api/auth/aceitar-convite', { token: resetToken, senha: nextPassword }))
    expect(changed.status).toBe(201)
    const newToken = tokenOf(changed)
    const oldClaims = await verifyToken(oldToken), newClaims = await verifyToken(newToken)
    expect(oldClaims?.iat).toBe(second / 1000)
    expect(newClaims?.iat).toBe(second / 1000)
    const persisted = await db.usuario.findUniqueOrThrow({ where: { id: f.actor.user.id } })
    expect(persisted.sessoesValidasDesde?.getTime()).toBe(second + 900)
    // Characterization of the gap, not acceptance of this security behavior.
    expect((await authenticatedMe(oldToken)).status).toBe(200)
    expect((await authenticatedMe(newToken)).status).toBe(200)
    vi.setSystemTime(second + 17_000)
    expect((await authenticatedMe(oldToken)).status).toBe(200)
    const nextLogin = await login(bodyRequest('/api/auth/login', { email: f.actor.user.email, senha: nextPassword }))
    expect(nextLogin.status).toBe(200)
    expect((await authenticatedMe(tokenOf(nextLogin))).status).toBe(200)
  })

  it('AUT-02 observed baseline: cache aquecido aceita a sessão anterior até expirar; sessão nova continua válida', async () => {
    const f = await fixture()
    vi.useFakeTimers({ toFake: ['Date'] })
    const second = new Date('2026-11-06T13:00:00.000Z').getTime()
    vi.setSystemTime(second + 100)
    const before = await login(bodyRequest('/api/auth/login', { email: f.actor.user.email, senha: password }))
    expect(before.status).toBe(200)
    const oldToken = tokenOf(before)
    expect((await authenticatedMe(oldToken)).status).toBe(200)
    const resetToken = await createReset(f)
    vi.setSystemTime(second + 1_100)
    const changed = await acceptReset(bodyRequest('/api/auth/aceitar-convite', { token: resetToken, senha: nextPassword }))
    expect(changed.status).toBe(201)
    const newToken = tokenOf(changed)
    expect((await authenticatedMe(oldToken)).status).toBe(200)
    vi.setSystemTime(second + 15_101)
    expect((await authenticatedMe(oldToken)).status).toBe(401)
    expect((await authenticatedMe(newToken)).status).toBe(200)
  })
})
