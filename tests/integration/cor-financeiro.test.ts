import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import { financeiro } from '@/modules/financeiro'
import { DespesasV3 } from '@/modules/financeiro/application/use-cases/DespesasV3'
import { PrismaDespesasV3 } from '@/modules/financeiro/infrastructure/PrismaDespesasV3'
import { CaixaV3, type CaixaRepo } from '@/modules/financeiro/application/use-cases/CaixaV3'
import { PrismaCaixaV3 } from '@/modules/financeiro/infrastructure/PrismaCaixaV3'
import { POST as closeHttp } from '@/app/api/atendimentos/fechar/route'
import { POST as payHttp } from '@/app/api/saldos/pagar/route'
import { POST as reverseHttp } from '@/app/api/transacoes/[id]/estornar/route'
import { POST as previewHttp } from '@/app/api/atendimentos/previa/route'
import { professionalActorFixture } from '../helpers/postgres-fixtures'
import { cleanupSalon, financialFixture } from '../helpers/postgres-fixtures'

const salons: string[] = []
async function fixture() { const f = await financialFixture(); salons.push(f.salon.id); return f }
function http(ctx: { salonId: string; userId: string; role: string; profissionalId: string | null }, body: unknown, key: string = randomUUID()) {
  return new Request('http://localhost/api/atendimentos/fechar', { method: 'POST', headers: { 'content-type': 'application/json', 'x-salon-id': ctx.salonId, 'x-user-id': ctx.userId, 'x-user-role': ctx.role, ...(ctx.profissionalId ? { 'x-profissional-id': ctx.profissionalId } : {}), 'idempotency-key': key }, body: JSON.stringify(body) })
}
async function effects(salonId: string) {
  return Promise.all([db.pagamento.count({ where: { agendamento: { salonId } } }), db.ledger.count({ where: { salonId } }), db.saldoProfissional.count({ where: { salonId } }), db.idempotentOperation.count({ where: { salonId } }), db.domainEventOutbox.count({ where: { salonId } })])
}

describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION !== '1')('COR-02 PostgreSQL', () => {
  afterAll(async () => { for (const id of salons) await cleanupSalon(id); await db.$disconnect() })
  it('FIN-01/02/04/05: desconto fracionário reconcilia prévia, recibo, saldo e ledger sem perder centavos', async () => {
    const f = await fixture()
    await db.servico.update({ where: { id: f.servico.id }, data: { precoBase: 100.01 } })
    const body = { agendamentoId: f.agendamento.id, formaPagamento: 'pix', valorCobrado: 99.99, valorGorjeta: 0.03, fornecedorPrincipalId: f.parceiro.id, assistenteId: f.assistente.id, taxaAssistente: 0.01 }
    const preview = await previewHttp(http(f.ctx, body))
    expect(preview.status).toBe(200)
    const p = await preview.json()
    // A=round(99.99*30%)=30.00; B=20.00; C=residual49.99. C-.01 assistant+.03 tip=50.01.
    expect(p).toMatchObject({ valorServicos: 99.99, valorTotal: 100.02, descontoAplicado: 0.02, valorGorjeta: 0.03, distribuicao: { salao: 30 } })
    expect(await effects(f.salon.id)).toEqual([0,0,0,0,0])
    const key = randomUUID(), command = { ...body, expectedPreviewVersion: p.previewVersion }
    const response = await closeHttp(http(f.ctx, command, key))
    expect(response.status).toBe(200)
    const receipt = await response.json()
    expect(receipt).toMatchObject({ valorTotal: 100.02, descontoAplicado: 0.02 })
    const payments = await db.$queryRaw<Array<{ total: number; servicos: number; gorjeta: number }>>`SELECT valor_total AS total, valor_servicos AS servicos, valor_gorjeta AS gorjeta FROM pagamentos WHERE agendamento_id=${f.agendamento.id}`
    expect(payments).toEqual([{ total:10002, servicos:9999, gorjeta:3 }])
    const balances = await db.$queryRaw<Array<{ id: string; centavos: number }>>`SELECT profissional_id AS id, saldo_a_pagar AS centavos FROM saldo_profissional WHERE salon_id=${f.salon.id}`
    expect(Object.fromEntries(balances.map(x=>[x.id,x.centavos]))).toEqual({ [f.profissional.id]:5001, [f.parceiro.id]:2000, [f.assistente.id]:1 })
    const ledger = await db.$queryRaw<Array<{ tipo: string; centavos: number }>>`SELECT tipo_movimento AS tipo, sum(valor)::int AS centavos FROM ledger WHERE salon_id=${f.salon.id} GROUP BY tipo_movimento`
    expect(Object.fromEntries(ledger.map(x=>[x.tipo,x.centavos]))).toEqual({ receita:10002, comissao_profissional:-7002 })
    const before = await effects(f.salon.id)
    await db.servico.update({ where: { id: f.servico.id }, data: { precoBase: 200 } })
    const replay = await closeHttp(http(f.ctx, command, key))
    expect(replay.status).toBe(200); expect(await replay.json()).toEqual(receipt)
    expect((await closeHttp(http(f.ctx, { ...command, valorGorjeta: 0.04 }, key))).status).toBe(409)
    expect(await effects(f.salon.id)).toEqual(before)
  })

  it('FIN-01/04: desconto inválido ou beneficiário alheio não grava; desconto total permanece permitido', async () => {
    const f = await fixture(), other = await fixture()
    for (const [extra, status] of [[{ valorCobrado:201 },400], [{ valorCobrado:-0.01 },400], [{ fornecedorPrincipalId:other.profissional.id },404]] as const) {
      expect((await closeHttp(http(f.ctx, { agendamentoId:f.agendamento.id, formaPagamento:'pix', ...extra }))).status).toBe(status)
      expect(await effects(f.salon.id)).toEqual([0,0,0,0,0])
    }
    const response = await closeHttp(http(f.ctx, { agendamentoId:f.agendamento.id, formaPagamento:'pix', valorCobrado:0 }))
    expect(response.status).toBe(200)
    expect((await response.json()).valorTotal).toBe(0)
    const [payment] = await db.$queryRaw<Array<{ valor_total: number }>>`SELECT valor_total FROM pagamentos WHERE agendamento_id=${f.agendamento.id}`
    expect(payment.valor_total).toBe(0)
  })

  it('FIN-09/10: recepção cobra sem divisão financeira e profissional tem ganhos próprios reais', async () => {
    const f = await fixture()
    await db.salon.update({ where: { id:f.salon.id }, data: { timeZone:'America/Sao_Paulo' } })
    const rec = await db.usuario.create({ data: { salonId:f.salon.id, nome:'Recepção COR02', email:`rec-${randomUUID()}@example.test`, senha:'fixture', papel:'recepcionista' } })
    const ctx = { ...f.ctx, userId:rec.id, role:'recepcionista' }
    const own = await professionalActorFixture(f.salon.id,f.profissional.id)
    const other = await professionalActorFixture(f.salon.id,f.parceiro.id)
    const empty = await financeiro.ganhos(own.ctx,'dia','2026-10-31')
    expect(empty).toMatchObject({ total:0, comissoes:0, gorjetas:0, atendimentos:0, recibos:[] })
    const body = { agendamentoId:f.agendamento.id, formaPagamento:'pix', valorGorjeta:3.21 }
    const p = await previewHttp(http(ctx,body)); expect(p.status).toBe(200)
    const preview = await p.json()
    expect(preview).toMatchObject({ valorTotal:203.21, valorGorjeta:3.21, descontoAplicado:0 })
    expect(Object.keys(preview).sort()).toEqual(['agendamentoId','unit','valorTotal','descontoAplicado','valorGorjeta','previewVersion'].sort())
    const key = randomUUID(), response = await closeHttp(http(ctx,body,key)); expect(response.status).toBe(200)
    const receipt = await response.json()
    expect(receipt).toMatchObject({ valorTotal:203.21, valorGorjeta:3.21 })
    expect(receipt).not.toHaveProperty('comissao'); expect(receipt).not.toHaveProperty('creditosProfissionais')
    await db.pagamento.updateMany({ where:{agendamentoId:f.agendamento.id}, data:{dataPagamento:new Date('2026-10-31T15:00:00Z')} })
    expect(await financeiro.ganhos(own.ctx,'dia','2026-10-31')).toMatchObject({ total:103.21, comissoes:100, gorjetas:3.21, atendimentos:1, saldoAPagar:103.21 })
    expect(await financeiro.ganhos(other.ctx,'dia','2026-10-31')).toMatchObject({ total:0, recibos:[] })
    const counts = await effects(f.salon.id)
    expect((await closeHttp(http(other.ctx,body,key))).status).toBe(403)
    expect(await effects(f.salon.id)).toEqual(counts)
  })

  it.each([false, true])('FIN-03: sublocada geraFinanceiro=%s concilia recibo, pagamento, saldo e ledger', async geraFinanceiro => {
    const f = await fixture()
    await db.profissional.update({ where: { id: f.profissional.id }, data: { tipoVinculo: 'sublocada', geraFinanceiro } })
    const body = { agendamentoId: f.agendamento.id, formaPagamento: 'pix' }
    const response = await closeHttp(http(f.ctx, body))
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ valorTotal: 200, gorjeta: 0, comissao: { fatiaA: 0, fatiaB: 0, fatiaC: 0, lucroSalao: 0, totalProfissional: geraFinanceiro ? 200 : 0 } })
    const payments = await db.$queryRaw<Array<{total:number;servicos:number;gorjeta:number}>>`SELECT valor_total AS total, valor_servicos AS servicos, valor_gorjeta AS gorjeta FROM pagamentos WHERE agendamento_id=${f.agendamento.id}`
    expect(payments).toEqual([{ total: 20000, servicos: 20000, gorjeta: 0 }])
    const balance = await db.$queryRaw<Array<{centavos:number}>>`SELECT saldo_a_pagar AS centavos FROM saldo_profissional WHERE salon_id=${f.salon.id} AND profissional_id=${f.profissional.id}`
    expect(balance).toEqual(geraFinanceiro ? [{ centavos: 20000 }] : [])
    const ledger = await db.$queryRaw<Array<{tipo:string;centavos:number;profissional_id:string|null}>>`SELECT tipo_movimento AS tipo, valor AS centavos, profissional_id FROM ledger WHERE salon_id=${f.salon.id} ORDER BY tipo_movimento`
    expect(ledger).toEqual(geraFinanceiro ? [{ tipo:'comissao_profissional',centavos:-20000,profissional_id:f.profissional.id }, { tipo:'receita_sublocada',centavos:20000,profissional_id:null }] : [{ tipo:'receita_sublocada',centavos:20000,profissional_id:null }])
    expect(await db.comissao.count({ where: { agendamentoId: f.agendamento.id } })).toBe(0)
  })

  it('FIN-06: repasse parcial, inválidos, total restante e replay reconciliam HTTP e SQL', async () => {
    const f = await fixture()
    await db.saldoProfissional.create({ data: { salonId:f.salon.id, profissionalId:f.profissional.id, saldoAPagar:100 } })
    const partial = { profissionalId:f.profissional.id, valor:40 }, partialKey = randomUUID()
    const response = await payHttp(http(f.ctx, partial, partialKey))
    expect(response.status).toBe(200)
    const receipt = await response.json()
    expect(receipt).toMatchObject({ profissional:'Executor', valorRepasse:40, saldoRestante:60 })
    const before = await effects(f.salon.id)
    const balances = async () => db.$queryRaw<Array<{saldo:number}>>`SELECT saldo_a_pagar AS saldo FROM saldo_profissional WHERE salon_id=${f.salon.id} AND profissional_id=${f.profissional.id}`
    const movements = async () => db.$queryRaw<Array<{valor:number}>>`SELECT valor FROM ledger WHERE salon_id=${f.salon.id} AND tipo_movimento='pagamento_profissional' ORDER BY valor`
    expect(await balances()).toEqual([{ saldo:6000 }])
    expect(await movements()).toEqual([{ valor:-4000 }])
    for (const valor of [0, -1, 60.01]) {
      expect((await payHttp(http(f.ctx, { profissionalId:f.profissional.id, valor }))).status).toBe(400)
      expect(await effects(f.salon.id)).toEqual(before)
      expect(await balances()).toEqual([{ saldo:6000 }])
      expect(await movements()).toEqual([{ valor:-4000 }])
    }
    const replay = await payHttp(http(f.ctx, partial, partialKey))
    expect(replay.status).toBe(200); expect(await replay.json()).toEqual(receipt)
    expect(await effects(f.salon.id)).toEqual(before)
    const totalKey = randomUUID(), total = { profissionalId:f.profissional.id, valor:60 }
    const final = await payHttp(http(f.ctx, total, totalKey))
    expect(final.status).toBe(200); const finalReceipt = await final.json()
    expect(finalReceipt).toMatchObject({ valorRepasse:60, saldoRestante:0 })
    expect(await balances()).toEqual([{ saldo:0 }])
    expect(await movements()).toEqual([{ valor:-6000 }, { valor:-4000 }])
    const after = await effects(f.salon.id)
    const finalReplay = await payHttp(http(f.ctx, total, totalKey))
    expect(finalReplay.status).toBe(200); expect(await finalReplay.json()).toEqual(finalReceipt)
    expect(await effects(f.salon.id)).toEqual(after)
    expect(await balances()).toEqual([{ saldo:0 }])
    expect(await movements()).toEqual([{ valor:-6000 }, { valor:-4000 }])
  })

  it('FIN-07: comissão já paga parcialmente não pode ser estornada até recompor saldo; replay não duplica', async () => {
    const f = await fixture()
    await financeiro.fechar(f.ctx, { agendamentoId:f.agendamento.id, formaPagamento:'pix' }, randomUUID())
    const original = await db.ledger.findFirstOrThrow({ where:{ salonId:f.salon.id, profissionalId:f.profissional.id, tipoMovimento:'comissao_profissional' } })
    await financeiro.pagar(f.ctx, { profissionalId:f.profissional.id, valor:40 }, randomUUID())
    const payout = await db.ledger.findFirstOrThrow({ where:{ salonId:f.salon.id, tipoMovimento:'pagamento_profissional' } })
    const snapshot = async () => ({ counts:await effects(f.salon.id), balances:await db.$queryRaw<Array<{saldo:number}>>`SELECT saldo_a_pagar AS saldo FROM saldo_profissional WHERE salon_id=${f.salon.id} AND profissional_id=${f.profissional.id}`, rows:await db.$queryRaw<Array<{id:string;valor:number;estorno_de_id:string|null}>>`SELECT id,valor,estorno_de_id FROM ledger WHERE salon_id=${f.salon.id} ORDER BY id` })
    const before = await snapshot(); expect(before.balances).toEqual([{ saldo:6000 }])
    const reverse = (id:string,key:string) => reverseHttp(http(f.ctx, {}, key), { params:Promise.resolve({id}) })
    expect((await reverse(original.id,randomUUID())).status).toBe(400)
    expect(await snapshot()).toEqual(before)
    const payoutReverse = await reverse(payout.id,randomUUID()); expect(payoutReverse.status).toBe(200)
    const key=randomUUID(), success=await reverse(original.id,key); expect(success.status).toBe(200)
    const receipt=await success.json(); expect(receipt).toMatchObject({ valor:100 })
    const after=await snapshot(); expect(after.balances).toEqual([{ saldo:0 }])
    expect(after.rows.find(row=>row.id===original.id)).toMatchObject({ valor:-10000, estorno_de_id:null })
    expect(after.rows.filter(row=>row.estorno_de_id===original.id)).toMatchObject([{ valor:10000 }])
    const replay=await reverse(original.id,key); expect(replay.status).toBe(200); expect(await replay.json()).toEqual(receipt)
    expect((await reverse(original.id,randomUUID())).status).toBe(409)
    expect(await snapshot()).toEqual(after)
  })

  it('FIN-08: caixa persiste snapshot, diferença e evento com operação pai', async () => {
    const f = await financialFixture(); salons.push(f.salon.id)
    await financeiro.fechar(f.ctx, { agendamentoId: f.agendamento.id, formaPagamento: 'pix', valorGorjeta: 1.23 }, randomUUID())
    await db.pagamento.updateMany({ where: { agendamentoId: f.agendamento.id }, data: { dataPagamento: new Date('2026-10-31T20:00:00Z') } })
    const caixa = new CaixaV3(new PrismaCaixaV3(), () => new Date('2026-10-31T21:00:00Z'))
    const formas = ['dinheiro', 'pix', 'debito', 'credito_vista', 'credito_parcelado'].map(forma => ({ forma, informado: forma === 'pix' ? 200 : 0 }))
    await expect(caixa.fechar(f.ctx, { data: '2026-10-31', formas })).rejects.toThrow('Motivo obrigatório')
    expect(await db.fechamentoCaixa.count({ where: { salonId: f.salon.id } })).toBe(0)
    const failingRepo: CaixaRepo = { run: (ctx, fn) => new PrismaCaixaV3().run(ctx, tx => fn({ ...tx, publicar: async (...args) => { await tx.publicar(...args); throw new Error('failure after cash event') } })) }
    const failing = new CaixaV3(failingRepo, () => new Date('2026-10-31T21:00:00Z'))
    await expect(failing.fechar(f.ctx, { data: '2026-10-31', formas, motivo: 'Diferença conferida' })).rejects.toThrow('failure after cash event')
    expect(await db.fechamentoCaixa.count({ where: { salonId: f.salon.id } })).toBe(0)
    expect(await db.fechamentoCaixaForma.count({ where: { salonId: f.salon.id } })).toBe(0)
    expect(await db.idempotentOperation.count({ where: { salonId: f.salon.id, operationScope: 'caixa:fechar' } })).toBe(0)
    expect(await db.domainEventOutbox.count({ where: { salonId: f.salon.id, eventType: 'caixa.fechado' } })).toBe(0)
    const result = await caixa.fechar(f.ctx, { data: '2026-10-31', formas, motivo: 'Diferença conferida' })
    expect(result.recebido.valor).toBe(201.23)
    expect(result.fechamento.formas.find(x => x.forma === 'pix')).toMatchObject({ esperado: 201.23, informado: 200, diferenca: -1.23, motivo: 'Diferença conferida' })
    const [row] = await db.$queryRaw<Array<{total_centavos:number; esperado:number; informado:number; diferenca:number}>>`
      SELECT c.total_centavos, f.esperado, f.informado, f.diferenca FROM fechamentos_caixa c JOIN fechamento_caixa_formas f ON f.fechamento_caixa_id = c.id WHERE c.salon_id = ${f.salon.id} AND f.forma = 'pix'`
    expect(row).toEqual({ total_centavos: 20123, esperado: 20123, informado: 20000, diferenca: -123 })
    await expect(caixa.fechar(f.ctx, { data: '2026-10-31', formas, motivo: 'Diferença conferida' })).rejects.toMatchObject({ code: 'CAIXA_JA_FECHADO' })
    expect(await db.idempotentOperation.count({ where: { salonId: f.salon.id, operationScope: 'caixa:fechar' } })).toBe(1)
    expect(await caixa.ler(f.ctx, '2026-10-31')).toEqual(JSON.parse(JSON.stringify(result)))
    expect(await db.domainEventOutbox.count({ where: { salonId: f.salon.id, eventType: 'caixa.fechado' } })).toBe(1)
  })
  it('FIN-08: cinco formas, troco, despesa da gaveta e repasse PIX reconciliam o caixa em centavos', async () => {
    const f = await fixture()
    await db.salon.update({where:{id:f.salon.id},data:{trocoInicialCentavos:500}})
    const methods = ['dinheiro','pix','debito','credito_vista','credito_parcelado']
    const values = [11.11,22.22,33.33,44.44,55.55]
    for (let i=0;i<methods.length;i++) {
      await db.servico.update({where:{id:f.servico.id},data:{precoBase:values[i]}})
      const appointment = i===0 ? f.agendamento : await db.agendamento.create({data:{salonId:f.salon.id,clienteId:f.cliente.id,profissionalId:f.profissional.id,servicoId:f.servico.id,dataHora:new Date('2026-10-31T12:00Z')}})
      await financeiro.fechar(f.ctx,{agendamentoId:appointment.id,formaPagamento:methods[i]},randomUUID())
      await db.pagamento.updateMany({where:{agendamentoId:appointment.id},data:{dataPagamento:new Date('2026-10-31T19:00Z')}})
    }
    const expenses = new DespesasV3(new PrismaDespesasV3(),()=>new Date('2026-10-31T19:00Z'))
    await expenses.criar(f.ctx,{descricao:'Compra conferida',valor:1.23,origem:'gaveta',tipo:'variavel',competencia:'2026-10',pagaEm:'2026-10-31'})
    await financeiro.pagar(f.ctx,{profissionalId:f.profissional.id,valor:2.34},randomUUID())
    await db.ledger.updateMany({where:{salonId:f.salon.id,tipoMovimento:'pagamento_profissional'},data:{createdAt:new Date('2026-10-31T19:00Z')}})
    const caixa = new CaixaV3(new PrismaCaixaV3(),()=>new Date('2026-10-31T21:00Z'))
    const expected = [14.88,19.88,33.33,44.44,55.55]
    const result = await caixa.fechar(f.ctx,{data:'2026-10-31',formas:methods.map((forma,i)=>({forma,informado:expected[i]}))})
    expect(result).toMatchObject({recebido:{valor:166.65,quantidade:5},trocoInicial:5,despesasGaveta:1.23,repasses:2.34})
    expect(result.fechamento.formas.map(x=>[x.forma,x.esperado,x.informado,x.diferenca])).toEqual(methods.map((forma,i)=>[forma,expected[i],expected[i],0]))
    const rows = await db.$queryRaw<Array<{forma:string;esperado:number;informado:number;diferenca:number}>>`SELECT forma,esperado,informado,diferenca FROM fechamento_caixa_formas WHERE salon_id=${f.salon.id} ORDER BY forma`
    expect(rows).toEqual(methods.map((forma,i)=>({forma,esperado:Math.round(expected[i]*100),informado:Math.round(expected[i]*100),diferenca:0})).sort((a,b)=>a.forma.localeCompare(b.forma)))
    const payments = await db.$queryRaw<Array<{forma:string;valor:number}>>`SELECT forma_pagamento AS forma,sum(valor_total)::int AS valor FROM pagamentos p JOIN agendamentos a ON a.id=p.agendamento_id WHERE a.salon_id=${f.salon.id} GROUP BY forma_pagamento ORDER BY forma_pagamento`
    expect(payments).toEqual(methods.map((forma,i)=>({forma,valor:Math.round(values[i]*100)})).sort((a,b)=>a.forma.localeCompare(b.forma)))
  })

  it('FIN-08 TMP-07: competência civil de janeiro e corte exato do recebimento em fevereiro', async () => {
    const f = await financialFixture(); salons.push(f.salon.id)
    await db.salon.update({ where: { id: f.salon.id }, data: { timeZone: 'America/Sao_Paulo', trocoInicialCentavos: 0 } })
    await db.agendamento.update({ where: { id: f.agendamento.id }, data: { dataHora: new Date('2026-01-31T23:30:00Z') } })
    const ids = [f.agendamento.id]
    for (let i = 0; i < 2; i++) {
      const a = await db.agendamento.create({ data: { salonId: f.salon.id, clienteId: f.cliente.id, profissionalId: f.profissional.id, servicoId: f.servico.id, dataHora: new Date('2026-01-31T23:30:00Z') } })
      ids.push(a.id)
    }
    const times = ['2026-02-01T03:29:59.999Z', '2026-02-01T03:30:00.000Z', '2026-02-01T03:30:00.001Z']
    async function pay(index: number) {
      await db.servico.update({ where: { id: f.servico.id }, data: { precoBase: (index + 1) * 100 } })
      await financeiro.fechar(f.ctx, { agendamentoId: ids[index], formaPagamento: 'pix' }, randomUUID())
      await db.pagamento.updateMany({ where: { agendamentoId: ids[index] }, data: { dataPagamento: new Date(times[index]) } })
    }
    await pay(0)
    const caixa = new CaixaV3(new PrismaCaixaV3(), () => new Date('2026-02-01T03:30:00Z'))
    const formas = ['dinheiro', 'pix', 'debito', 'credito_vista', 'credito_parcelado'].map(forma => ({ forma, informado: forma === 'pix' ? 100 : 0 }))
    const closed = await caixa.fechar(f.ctx, { data: '2026-02-01', formas })
    await pay(1)
    await pay(2)
    expect(closed.recebido.valor).toBe(100)
    expect(await caixa.ler(f.ctx, '2026-02-01')).toEqual(JSON.parse(JSON.stringify(closed)))
    const next = await caixa.ler(f.ctx, '2026-02-02')
    expect('recebido' in next && next.recebido.valor).toBe(500)
    const [sql] = await db.$queryRaw<Array<{janeiro:number; fevereiro:number}>>`SELECT sum(p.valor_servicos) FILTER (WHERE a.data_hora >= '2026-01-01' AND a.data_hora < '2026-02-01')::int AS janeiro, sum(p.valor_total) FILTER (WHERE p.data_pagamento >= '2026-02-01T03:00:00Z' AND p.data_pagamento < '2026-03-01T03:00:00Z')::int AS fevereiro FROM pagamentos p JOIN agendamentos a ON a.id=p.agendamento_id WHERE a.salon_id=${f.salon.id}`
    expect(sql).toEqual({ janeiro: 60000, fevereiro: 60000 })
    const allocation = await db.$queryRaw<Array<{id:string;instante:Date;centavos:number;dia_caixa:string}>>`SELECT p.agendamento_id AS id,p.data_pagamento AS instante,p.valor_total AS centavos,CASE WHEN p.data_pagamento<c.fechado_em THEN '2026-02-01' ELSE '2026-02-02' END AS dia_caixa FROM pagamentos p JOIN agendamentos a ON a.id=p.agendamento_id JOIN fechamentos_caixa c ON c.salon_id=a.salon_id AND c.data='2026-02-01' WHERE a.salon_id=${f.salon.id} ORDER BY p.data_pagamento`
    expect(allocation).toEqual(ids.map((id,i)=>({id,instante:new Date(times[i]),centavos:(i+1)*10000,dia_caixa:i===0?'2026-02-01':'2026-02-02'})))

    const january = await financeiro.resumo(f.ctx, new URLSearchParams({ data: '2026-02-01', mes: '1', ano: '2026' }))
    expect(january.faturamentoBruto).toBe(600)
    expect(january.mes.faturamentoBruto).toBe(600)
  })

})
