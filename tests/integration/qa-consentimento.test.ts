import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import { clientesV3 } from '@/modules/clientes'
import { POST as addCare, DELETE as removeCare } from '@/app/api/clientes/[id]/cuidados/route'
import { GET as customerFile } from '@/app/api/clientes/[id]/route'
import { PUT as publicProfile } from '@/app/api/agendar/[slug]/perfil/route'
import { POST as publicSummary } from '@/app/api/agenda/[id]/resumo-publico/route'
import { bookingGrant, customerGrant } from '@/shared/http/public-booking'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { cleanupSalon, financialFixture, professionalActorFixture } from '../helpers/postgres-fixtures'

const salons: string[] = []
async function fixture() { const f = await financialFixture(); salons.push(f.salon.id); return f }
const params = (id: string) => ({ params: Promise.resolve({ id }) })
const headers = (ctx: TenantRequestContext) => ({ 'content-type': 'application/json', 'x-salon-id': ctx.salonId, 'x-user-id': ctx.userId, 'x-user-role': ctx.role, ...(ctx.profissionalId ? { 'x-profissional-id': ctx.profissionalId } : {}) })
const careRequest = (ctx: TenantRequestContext, body: unknown) => new Request('http://localhost/api/clientes/id/cuidados', { method: 'POST', headers: headers(ctx), body: JSON.stringify(body) })
const profileRequest = (token: string, body: unknown) => new Request('http://localhost/api/agendar/slug/perfil', { method: 'PUT', headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body) })
const care = { tipo: 'alergia', texto: '  Evitar produto QA  ', consentimento: { origem: 'balcao' } }

describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION !== '1')('QAX-01: consentimento persistido e privacidade', () => {
  afterAll(async () => { for (const id of salons) await cleanupSalon(id); await db.$disconnect() })

  it('CON-01: POST persiste texto, origem, data e escopo conferidos por SQL independente', async () => {
    const f = await fixture(), before = new Date()
    const response = await addCare(careRequest(f.ctx, care), params(f.cliente.id))
    expect(response.status).toBe(201)
    const { id } = await response.json()
    const rows = await db.$queryRaw<Array<{ id: string; salon_id: string; cliente_id: string; texto: string; consentimento_origem: string; consentimento_em: Date }>>`
      SELECT id, salon_id, cliente_id, texto, consentimento_origem, consentimento_em FROM cliente_cuidados WHERE id = ${id}`
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ id, salon_id: f.salon.id, cliente_id: f.cliente.id, texto: 'Evitar produto QA', consentimento_origem: 'balcao' })
    expect(rows[0].consentimento_em.getTime()).toBeGreaterThanOrEqual(before.getTime())
    expect(rows[0].consentimento_em.getTime()).toBeLessThanOrEqual(Date.now())
  })

  it('CON-02: sem aceite ou cuidado inválido não grava nem altera email/cuidados existentes', async () => {
    const f = await fixture()
    expect((await addCare(careRequest(f.ctx, { tipo: 'alergia', texto: 'Sem aceite' }), params(f.cliente.id))).status).toBe(400)
    expect(await db.clienteCuidado.count({ where: { salonId: f.salon.id } })).toBe(0)
    await clientesV3.cuidado(f.ctx, f.cliente.id, care)
    const before = await db.clienteCuidado.findMany({ where: { salonId: f.salon.id } })
    const token = await customerGrant(f.salon.id, f.cliente.id)
    for (const payload of [
      { email: 'changed@example.test', cuidados: [{ tipo: 'livre', texto: 'Sem aceite' }] },
      { email: 'changed@example.test', cuidados: [{ tipo: 'invalido', texto: 'Erro' }], consentimentoCuidados: true },
    ]) {
      const res = await publicProfile(profileRequest(token, payload), { params: Promise.resolve({ slug: f.salon.slug }) })
      expect(res.status).toBe(400)
      expect((await db.cliente.findUniqueOrThrow({ where: { id: f.cliente.id } })).email).toBeNull()
      expect(await db.clienteCuidado.findMany({ where: { salonId: f.salon.id } })).toEqual(before)
    }
  })

  it('CON-03: grant válido substitui cuidados ativos e persiste origem link sem tocar outra cliente', async () => {
    const f = await fixture(), another = await db.cliente.create({ data: { salonId: f.salon.id, nome: 'Outra Cliente QA', telefone: '11944445555' } })
    await clientesV3.cuidado(f.ctx, f.cliente.id, care)
    await clientesV3.cuidado(f.ctx, another.id, { ...care, texto: 'Não alterar outra cliente' })
    const untouched = await db.clienteCuidado.findMany({ where: { clienteId: another.id } })
    const before = new Date(), token = await customerGrant(f.salon.id, f.cliente.id)
    const res = await publicProfile(profileRequest(token, { email: 'verified@example.test', cuidados: [{ tipo: 'sensibilidade', texto: '  Sensibilidade QA  ' }], consentimentoCuidados: true }), { params: Promise.resolve({ slug: f.salon.slug }) })
    expect(res.status).toBe(200)
    const rows = await db.clienteCuidado.findMany({ where: { clienteId: f.cliente.id }, orderBy: { consentimentoEm: 'asc' } })
    expect(rows).toHaveLength(2)
    expect(rows[0].removidoEm).not.toBeNull()
    expect(rows[1]).toMatchObject({ texto: 'Sensibilidade QA', consentimentoOrigem: 'link', removidoEm: null, salonId: f.salon.id })
    expect(rows[1].consentimentoEm.getTime()).toBeGreaterThanOrEqual(before.getTime())
    expect(rows[1].consentimentoEm.getTime()).toBeLessThanOrEqual(Date.now())
    expect((await clientesV3.ficha(f.ctx, f.cliente.id)).cuidados.map(c => c.texto)).toEqual(['Sensibilidade QA'])
    expect(await db.clienteCuidado.findMany({ where: { clienteId: another.id } })).toEqual(untouched)
    expect((await db.cliente.findUniqueOrThrow({ where: { id: f.cliente.id } })).email).toBe('verified@example.test')
  })

  it('CON-04: grant alheio/finalidade errada/body com clienteId são negados sem efeito na vítima', async () => {
    const f = await fixture(), other = await fixture(), payload = { cuidados: [{ tipo: 'livre', texto: 'Tentativa QA' }], consentimentoCuidados: true }
    const cases: Array<[string, unknown, number]> = [
      [await customerGrant(other.salon.id, other.cliente.id), payload, 403],
      [await bookingGrant('public:qa', f.salon.id, f.agendamento.id), payload, 401],
      [await customerGrant(f.salon.id, f.cliente.id), { ...payload, clienteId: other.cliente.id }, 400],
    ]
    for (const [token, body, status] of cases) {
      const res = await publicProfile(profileRequest(token, body), { params: Promise.resolve({ slug: f.salon.slug }) })
      expect(res.status).toBe(status)
    }
    expect(await db.clienteCuidado.count({ where: { salonId: { in: [f.salon.id, other.salon.id] } } })).toBe(0)
    expect((await db.cliente.findUniqueOrThrow({ where: { id: other.cliente.id } })).email).toBeNull()
  })

  it('CON-05: recepção vê cuidado sem financeiro, profissional alheia e resumo público não expõem saúde', async () => {
    const f = await fixture()
    await db.cliente.update({ where: { id: f.cliente.id }, data: { nome: 'Cliente Nome Privado QA', telefone: '11912349876' } })
    await clientesV3.cuidado(f.ctx, f.cliente.id, care)
    const receptionist = await db.usuario.create({ data: { salonId: f.salon.id, nome: 'Recepção QA', papel: 'recepcionista', email: `qa-${randomUUID()}@example.test`, senha: 'synthetic-fixture' } })
    const rec = { ...f.ctx, userId: receptionist.id, role: 'recepcionista' as const }
    const res = await customerFile(new Request('http://localhost/api/clientes/id', { headers: headers(rec) }), params(f.cliente.id))
    expect(res.status).toBe(200)
    const file = await res.json()
    expect(file.cuidados).toHaveLength(1)
    expect(file.cuidados[0].texto).toBe('Evitar produto QA')
    expect(file).not.toHaveProperty('totalGasto')
    for (const item of file.historico) expect(item).not.toHaveProperty('valor')
    const pro = await professionalActorFixture(f.salon.id, f.parceiro.id)
    expect((await customerFile(new Request('http://localhost/api/clientes/id', { headers: headers(pro.ctx) }), params(f.cliente.id))).status).toBe(404)
    await db.agendamento.update({ where: { id: f.agendamento.id }, data: { publicActorId: 'public:qa-consent' } })
    const token = await bookingGrant('public:qa-consent', f.salon.id, f.agendamento.id)
    const summary = await publicSummary(new Request('http://localhost/api/agenda/id/resumo-publico', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }), params(f.agendamento.id))
    expect(summary.status).toBe(200)
    const text = await summary.text()
    expect(text).not.toContain('Evitar produto QA')
    expect(text).not.toContain('11912349876')
    expect(text).not.toContain('Cliente Nome Privado QA')
  })

  it('CON-06: remoção autorizada oculta da ficha; outro salão não remove', async () => {
    const f = await fixture(), other = await fixture()
    const created = await clientesV3.cuidado(f.ctx, f.cliente.id, care)
    if (!('id' in created)) throw new Error('Cuidado não foi criado')
    const denied = await removeCare(new Request('http://localhost/api/clientes/id/cuidados', { method: 'DELETE', headers: headers(other.ctx) }), params(f.cliente.id))
    expect(denied.status).toBe(404)
    expect((await db.clienteCuidado.findUniqueOrThrow({ where: { id: created.id } })).removidoEm).toBeNull()
    const res = await removeCare(new Request('http://localhost/api/clientes/id/cuidados', { method: 'DELETE', headers: headers(f.ctx) }), params(f.cliente.id))
    expect(res.status).toBe(200)
    expect((await clientesV3.ficha(f.ctx, f.cliente.id)).cuidados).toEqual([])
    const stored = await db.clienteCuidado.findUniqueOrThrow({ where: { id: created.id } })
    expect(stored).toMatchObject({ clienteId: f.cliente.id, salonId: f.salon.id })
    expect(stored.removidoEm).not.toBeNull()
  })
})
