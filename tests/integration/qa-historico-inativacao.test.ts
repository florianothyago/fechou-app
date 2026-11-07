import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import { agenda, agendaActor } from '@/modules/agenda'
import { catalogo } from '@/modules/catalogo'
import { clientesV3 } from '@/modules/clientes'
import { financeiro } from '@/modules/financeiro'
import { cleanupSalon, financialFixture, professionalActorFixture } from '../helpers/postgres-fixtures'

const salons: string[] = []
async function fixture() { const f = await financialFixture(); salons.push(f.salon.id); return f }
async function durable(salonId: string) {
  const [payments, ledger, balances, receipts, events, appointments, extras] = await Promise.all([
    db.pagamento.findMany({ where: { agendamento: { salonId } }, orderBy: { id: 'asc' } }),
    db.ledger.findMany({ where: { salonId }, orderBy: { id: 'asc' } }),
    db.saldoProfissional.findMany({ where: { salonId }, orderBy: { id: 'asc' } }),
    db.idempotentOperation.findMany({ where: { salonId }, orderBy: [{ operationScope: 'asc' }, { operationId: 'asc' }] }),
    db.domainEventOutbox.findMany({ where: { salonId }, orderBy: { eventId: 'asc' } }),
    db.agendamento.findMany({ where: { salonId }, orderBy: { id: 'asc' } }),
    db.agendamentoAdicional.findMany({ where: { agendamento: { salonId } }, orderBy: { id: 'asc' } }),
  ])
  return { payments, ledger, balances, receipts, events, appointments, extras }
}

describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION !== '1')('QAX-02: histórico e inativação', () => {
  afterAll(async () => { for (const id of salons) await cleanupSalon(id); await db.$disconnect() })

  it.each(['servico', 'adicional', 'profissional', 'cliente'] as const)('HIS-01/02: inativar %s preserva dinheiro, recibo e histórico autorizado', async kind => {
    const f = await fixture()
    const extra = await catalogo.vincularUpsell(f.ctx, { servicoId: f.servico.id, nome: 'Adicional Histórico QA', preco: 17.36, duracaoMinutos: 15, modoComissao: 'herda' })
    await db.agendamentoAdicional.create({ data: { agendamentoId: f.agendamento.id, adicionalId: extra.id, profissionalId: f.profissional.id } })
    const command = { agendamentoId: f.agendamento.id, formaPagamento: 'pix', valorGorjeta: 4.29 }, key = randomUUID()
    const receipt = await financeiro.fechar(f.ctx, command, key)
    const query = new URLSearchParams({ data: '2026-10-31' })
    const before = await durable(f.salon.id), history = await financeiro.historico(f.ctx, query)
    const [raw] = await db.$queryRaw<Array<{ valor_total: number; valor_servicos: number; valor_gorjeta: number }>>`
      SELECT valor_total, valor_servicos, valor_gorjeta FROM pagamentos WHERE agendamento_id = ${f.agendamento.id}`
    expect(raw).toEqual({ valor_total: 22165, valor_servicos: 21736, valor_gorjeta: 429 })
    expect(history.quantidade).toBe(1)
    expect(history.total).toBe(221.65)

    if (kind === 'servico') await catalogo.removerServico(f.ctx, { id: f.servico.id })
    if (kind === 'adicional') await catalogo.removerAdicional(f.ctx, { id: extra.id })
    if (kind === 'profissional') await catalogo.removerProfissional(f.ctx, { id: f.profissional.id })
    // No customer deactivation command exists: this explicitly prepares inactive persisted state.
    if (kind === 'cliente') await db.cliente.update({ where: { id: f.cliente.id }, data: { ativo: false } })

    expect(await financeiro.fechar(f.ctx, command, key)).toEqual(receipt)
    expect(await financeiro.historico(f.ctx, query)).toEqual(history)
    expect(await durable(f.salon.id)).toEqual(before)
    const input = { profissionalId: f.profissional.id, servicoId: f.servico.id, clienteId: f.cliente.id, dataHora: '2026-11-10T14:00:00', ...(kind === 'adicional' ? { upsellIds: [extra.id] } : {}) }
    await expect(agenda.create(agendaActor(f.ctx), input, randomUUID())).rejects.toThrow()
    expect(await durable(f.salon.id)).toEqual(before)
    if (kind === 'servico') expect((await catalogo.listarServicos(f.ctx)).map(x => x.id)).not.toContain(f.servico.id)
    if (kind === 'adicional') expect((await catalogo.listarAdicionais(f.ctx)).map(x => x.id)).not.toContain(extra.id)
    if (kind === 'profissional') expect((await catalogo.listarProfissionais(f.ctx)).map(x => x.id)).not.toContain(f.profissional.id)
    if (kind === 'cliente') {
      expect((await clientesV3.listar(f.ctx, new URLSearchParams())).itens.map(x => x.id)).not.toContain(f.cliente.id)
      await expect(clientesV3.ficha(f.ctx, f.cliente.id)).rejects.toThrow('Cliente não encontrada')
    }
  })

  it.each(['servico', 'profissional'] as const)('HIS-03: inativação de %s disputa reserva sem estado impossível ou efeitos parciais', async kind => {
    const f = await fixture()
    await db.agendamento.update({ where: { id: f.agendamento.id }, data: { status: 'cancelado' } })
    const createKey = randomUUID()
    const results = await Promise.allSettled([
      kind === 'servico' ? catalogo.removerServico(f.ctx, { id: f.servico.id }) : catalogo.removerProfissional(f.ctx, { id: f.profissional.id }),
      agenda.create(agendaActor(f.ctx), { profissionalId: f.profissional.id, servicoId: f.servico.id, clienteId: f.cliente.id, dataHora: '2026-11-10T14:00:00' }, createKey),
    ])
    expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1)
    const active = kind === 'servico' ? (await db.servico.findUniqueOrThrow({ where: { id: f.servico.id } })).ativo : (await db.profissional.findUniqueOrThrow({ where: { id: f.profissional.id } })).ativo
    const bookings = await db.agendamento.count({ where: { salonId: f.salon.id, status: 'agendado' } })
    expect(bookings).toBe(active ? 1 : 0)
    expect(await db.idempotentOperation.count({ where: { salonId: f.salon.id, operationId: createKey } })).toBe(bookings)
    expect(await db.domainEventOutbox.count({ where: { salonId: f.salon.id } })).toBe(bookings)
    expect(await db.pagamento.count({ where: { agendamento: { salonId: f.salon.id } } })).toBe(0)
  })

  it('HIS-04: outro salão não inativa/recupera recibo e profissional inativa não ganha acesso histórico', async () => {
    const f = await fixture(), other = await fixture(), pro = await professionalActorFixture(f.salon.id, f.profissional.id)
    const body = { agendamentoId: f.agendamento.id, formaPagamento: 'pix' }, key = randomUUID()
    await financeiro.fechar(f.ctx, body, key)
    const before = await durable(f.salon.id)
    await expect(catalogo.removerServico(other.ctx, { id: f.servico.id })).rejects.toThrow('Servico nao encontrado')
    await expect(financeiro.closingContext(other.ctx, f.agendamento.id)).rejects.toThrow('Agendamento nao encontrado')
    await expect(financeiro.fechar(other.ctx, body, key)).rejects.toThrow()
    expect((await financeiro.historico(other.ctx, new URLSearchParams({ data: '2026-10-31' }))).quantidade).toBe(0)
    await catalogo.removerProfissional(f.ctx, { id: f.profissional.id })
    await expect(financeiro.closingContext(pro.ctx, f.agendamento.id)).rejects.toThrow()
    await expect(financeiro.fechar(pro.ctx, body, key)).rejects.toThrow()
    expect(await durable(f.salon.id)).toEqual(before)
  })
})
