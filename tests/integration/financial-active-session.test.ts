import { GET as professionalMe } from '@/app/api/profissional/me/route'
import { POST as closeAppointment } from '@/app/api/atendimentos/fechar/route'
import { POST as login } from '@/app/api/auth/login/route'
import { GET as balances } from '@/app/api/saldos/route'
import { hashPassword, verifyToken } from '@/lib/auth'
import { db } from '@/lib/db'
import { afterAll, describe, expect, it } from 'vitest'
import { cleanupSalon, financialFixture, professionalActorFixture } from '../helpers/postgres-fixtures'

const salons: string[] = []
async function fixture() {
  const value = await financialFixture()
  salons.push(value.salon.id)
  return value
}
async function loginContext(email: string, password: string) {
  const response = await login(new Request('http://localhost/api/auth/login', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, senha: password }),
  }))
  expect(response.status).toBe(200)
  const token = response.headers.get('set-cookie')?.split(';')[0]?.split('=').slice(1).join('=')
  expect(token).toBeTruthy()
  const claims = await verifyToken(token!)
  expect(claims).toBeTruthy()
  return { token: token!, headers: {
    'x-salon-id': claims!.salonId, 'x-user-id': claims!.userId, 'x-user-role': claims!.role,
    ...(claims!.profissionalId ? { 'x-profissional-id': claims!.profissionalId } : {}),
  } }
}
function request(path: string, headers: Record<string, string>, body?: unknown, operationId?: string) {
  return new Request(`http://localhost${path}`, {
    method: body === undefined ? 'GET' : 'POST', headers: {
      ...headers, ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(operationId ? { 'Idempotency-Key': operationId } : {}),
    }, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
}

describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION !== '1')('FIN-C active session authorization', () => {
  afterAll(async () => { for (const id of salons) await cleanupSalon(id); await db.$disconnect() })

  it('revokes professional reads, new commands, and receipt replay after deactivation without new financial effects', async () => {
    const f = await fixture()
    const actor = await professionalActorFixture(f.salon.id, f.profissional.id)
    const password = 'professional-session-password'
    await db.usuario.update({ where: { id: actor.user.id }, data: { senha: await hashPassword(password) } })
    const session = await loginContext(actor.user.email, password)
    const payload = { agendamentoId: f.agendamento.id, formaPagamento: 'pix' }

    const first = await closeAppointment(request('/api/atendimentos/fechar', session.headers, payload, 'pro-close-1'))
    expect(first.status).toBe(200)
    const before = {
      ledger: await db.ledger.count({ where: { salonId: f.salon.id } }),
      payment: await db.pagamento.count({ where: { agendamentoId: f.agendamento.id } }),
      receipt: await db.idempotentOperation.count({ where: { salonId: f.salon.id } }),
      outbox: await db.domainEventOutbox.count({ where: { salonId: f.salon.id } }),
    }

    await db.profissional.update({ where: { id: f.profissional.id }, data: { ativo: false } })
    expect((await professionalMe(request('/api/profissional/me', session.headers))).status).toBe(403)
    expect((await closeAppointment(request('/api/atendimentos/fechar', session.headers, payload, 'pro-close-2'))).status).toBe(403)
    expect((await closeAppointment(request('/api/atendimentos/fechar', session.headers, payload, 'pro-close-1'))).status).toBe(403)

    expect(await db.ledger.count({ where: { salonId: f.salon.id } })).toBe(before.ledger)
    expect(await db.pagamento.count({ where: { agendamentoId: f.agendamento.id } })).toBe(before.payment)
    expect(await db.idempotentOperation.count({ where: { salonId: f.salon.id } })).toBe(before.receipt)
    expect(await db.domainEventOutbox.count({ where: { salonId: f.salon.id } })).toBe(before.outbox)
  })

  it('denies financial reads and receipt replay after the manager user is removed', async () => {
    const f = await fixture()
    const password = 'manager-session-password'
    await db.usuario.update({ where: { id: f.manager.id }, data: { senha: await hashPassword(password) } })
    const session = await loginContext(f.manager.email, password)
    const payload = { agendamentoId: f.agendamento.id, formaPagamento: 'pix' }
    expect((await closeAppointment(request('/api/atendimentos/fechar', session.headers, payload, 'manager-close-1'))).status).toBe(200)
    const before = {
      ledger: await db.ledger.count({ where: { salonId: f.salon.id } }),
      payment: await db.pagamento.count({ where: { agendamentoId: f.agendamento.id } }),
      receipt: await db.idempotentOperation.count({ where: { salonId: f.salon.id } }),
      outbox: await db.domainEventOutbox.count({ where: { salonId: f.salon.id } }),
    }

    await db.usuario.delete({ where: { id: f.manager.id } })
    expect((await balances(request('/api/saldos', session.headers))).status).toBe(403)
    expect((await closeAppointment(request('/api/atendimentos/fechar', session.headers, payload, 'manager-close-1'))).status).toBe(403)
    expect(await db.ledger.count({ where: { salonId: f.salon.id } })).toBe(before.ledger)
    expect(await db.pagamento.count({ where: { agendamentoId: f.agendamento.id } })).toBe(before.payment)
    expect(await db.idempotentOperation.count({ where: { salonId: f.salon.id } })).toBe(before.receipt)
    expect(await db.domainEventOutbox.count({ where: { salonId: f.salon.id } })).toBe(before.outbox)
  })
})
