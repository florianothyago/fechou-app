import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import {
  financeiro, parcerias,
  FinanceiroUseCases,
  type ClosingSnapshot,
  type FinanceiroTx,
  type IFinanceiroCommandsFactory,
  type LedgerWrite,
  type PaymentWrite,
} from '@/modules/financeiro'
import type { IFinanceiroRepository } from '@/modules/financeiro/application/ports/IFinanceiroRepository'
import type { DurableCommand, OperationCallbacks, ReceiptCodec } from '@/shared/application/ports/IDurableOperation'
import { POST } from '@/app/api/atendimentos/fechar/route'
import { POST as POST_PREVIA } from '@/app/api/atendimentos/previa/route'
import { financialFixture, cleanupSalon } from '../helpers/postgres-fixtures'
const salons:string[]=[]
async function fixture(){const f=await financialFixture();salons.push(f.salon.id);return f}
describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION!=='1')('WP-002 real financial transactions',()=>{
  afterAll(async()=>{for(const id of salons)await cleanupSalon(id);await db.$disconnect()})
  it('EC-WP2-01: simultaneous closes create one payment, balances, receipt and durable event; replay recovers it',async()=>{
    const f=await fixture(),body={agendamentoId:f.agendamento.id,formaPagamento:'pix'},op=randomUUID()
    const results=await Promise.allSettled([financeiro.fechar(f.ctx,body,op),financeiro.fechar(f.ctx,body,randomUUID())])
    expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1)
    expect(await db.pagamento.count({where:{agendamentoId:f.agendamento.id}})).toBe(1)
    expect(await db.domainEventOutbox.count({where:{salonId:f.salon.id}})).toBe(1)
    const receipt=await db.idempotentOperation.findFirstOrThrow({where:{salonId:f.salon.id}})
    const replay=await financeiro.fechar(f.ctx,body,receipt.operationId)
    expect(replay.status).toBe('finalizado')
    expect(await db.saldoProfissional.findFirstOrThrow({where:{salonId:f.salon.id,profissionalId:f.profissional.id}})).toMatchObject({saldoAPagar:100})
  })
  it('EC-WP2-02: gross commissions, assistant fee and 100% tip go to correct beneficiaries',async()=>{
    const f=await fixture()
    await financeiro.fechar(f.ctx,{agendamentoId:f.agendamento.id,formaPagamento:'credito_vista',valorGorjeta:30,fornecedorPrincipalId:f.parceiro.id,assistenteId:f.assistente.id,taxaAssistente:15},randomUUID())
    const balances=await db.saldoProfissional.findMany({where:{salonId:f.salon.id}})
    const amount=(id:string)=>balances.find(b=>b.profissionalId===id)?.saldoAPagar
    expect(amount(f.profissional.id)).toBe(115);expect(amount(f.parceiro.id)).toBe(40);expect(amount(f.assistente.id)).toBe(15)
    const raw=await db.$queryRaw<Array<{payload:any}>>`SELECT payload FROM domain_event_outbox WHERE salon_id=${f.salon.id}`
    expect(raw[0].payload).toMatchObject({valorTotal:23000,valorGorjeta:3000})
  })
  it('EC-WP2-03/E-08P: authenticated foreign professional and other tenant are denied through real route',async()=>{
    const f=await fixture(),other=await fixture()
    for(const ctx of [{...f.ctx,role:'profissional',profissionalId:f.parceiro.id},other.ctx]){
      const response=await POST(new Request('http://localhost/api/atendimentos/fechar',{method:'POST',headers:{'content-type':'application/json','x-salon-id':ctx.salonId,'x-user-id':ctx.userId,'x-user-role':ctx.role,...(ctx.profissionalId?{'x-profissional-id':ctx.profissionalId}:{})},body:JSON.stringify({agendamentoId:f.agendamento.id,formaPagamento:'pix',salonId:other.salon.id})}))
      expect([403,404]).toContain(response.status)
    }
    expect(await db.pagamento.count({where:{agendamentoId:f.agendamento.id}})).toBe(0)
  })
  it.each([false,true])('EC-WP2-04: sublet geraFinanceiro=%s does not retain salon share',async geraFinanceiro=>{
    const f=await fixture();await db.profissional.update({where:{id:f.profissional.id},data:{tipoVinculo:'sublocada',geraFinanceiro,aluguelMensal:500}})
    const result=await financeiro.fechar(f.ctx,{agendamentoId:f.agendamento.id,formaPagamento:'pix'},randomUUID())
    expect(result.comissao.lucroSalao).toBe(0)
    const balances=await db.saldoProfissional.findMany({where:{salonId:f.salon.id}})
    expect(balances.reduce((sum,b)=>sum+b.saldoAPagar,0)).toBe(geraFinanceiro?200:0)
  })
  it('partilha por parceria concilia comissões e sublocação e isola salões',async()=>{
    const f=await fixture(),other=await fixture()
    await financeiro.fechar(f.ctx,{agendamentoId:f.agendamento.id,formaPagamento:'pix',valorGorjeta:30},randomUUID())
    await db.profissional.update({where:{id:f.parceiro.id},data:{tipoVinculo:'sublocada',geraFinanceiro:false}})
    const a=await db.agendamento.create({data:{salonId:f.salon.id,clienteId:f.cliente.id,profissionalId:f.parceiro.id,servicoId:f.servico.id,dataHora:new Date('2026-10-31T15:00:00Z')}})
    await financeiro.fechar(f.ctx,{agendamentoId:a.id,formaPagamento:'pix'},randomUUID())
    await financeiro.fechar(other.ctx,{agendamentoId:other.agendamento.id,formaPagamento:'pix'},randomUUID())
    const r=await parcerias(f.ctx,'dia','2026-10-31')
    expect(r).toMatchObject({faturamento:400,salao:100,comissionadas:100,sublocadas:200})
    await expect(parcerias({...f.ctx,role:'profissional',profissionalId:f.profissional.id},'dia','2026-10-31')).rejects.toThrow()
  })
  it('EC-WP2-05: concurrent withdrawal never goes negative and replay does not repay',async()=>{
    const f=await fixture();await db.saldoProfissional.create({data:{salonId:f.salon.id,profissionalId:f.profissional.id,saldoAPagar:100}})
    const body={profissionalId:f.profissional.id,valor:100}
    const results=await Promise.allSettled([financeiro.pagar(f.ctx,body,randomUUID()),financeiro.pagar(f.ctx,body,randomUUID())])
    expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1)
    expect((await db.saldoProfissional.findFirstOrThrow({where:{salonId:f.salon.id}})).saldoAPagar).toBe(0)
    const receipt=await db.idempotentOperation.findFirstOrThrow({where:{salonId:f.salon.id}})
    await financeiro.pagar(f.ctx,body,receipt.operationId)
    expect(await db.ledger.count({where:{salonId:f.salon.id,tipoMovimento:'pagamento_profissional'}})).toBe(1)
  })
  it('EC-WP2-06: double reversal and reversal of reversal are rejected, including concurrent requests',async()=>{
    const f=await fixture();await db.saldoProfissional.create({data:{salonId:f.salon.id,profissionalId:f.profissional.id,saldoAPagar:0}})
    const original=await db.ledger.create({data:{salonId:f.salon.id,tipoMovimento:'pagamento_profissional',descricao:'Original',valor:-100,profissionalId:f.profissional.id}})
    const outcomes=await Promise.allSettled([financeiro.estornar(f.ctx,original.id,randomUUID()),financeiro.estornar(f.ctx,original.id,randomUUID())])
    expect(outcomes.filter(r=>r.status==='fulfilled')).toHaveLength(1)
    const reversal=await db.ledger.findFirstOrThrow({where:{estornoDeId:original.id,salonId:f.salon.id}})
    await expect(financeiro.estornar(f.ctx,reversal.id,randomUUID())).rejects.toThrow()
    expect((await db.saldoProfissional.findFirstOrThrow({where:{salonId:f.salon.id}})).saldoAPagar).toBe(100)
  })
  it('EC-WP2-07: 23:30 UTC counts in its civil day/month; daily close is unique',async()=>{
    const f=await fixture();await financeiro.fechar(f.ctx,{agendamentoId:f.agendamento.id,formaPagamento:'pix'},randomUUID())
    await db.pagamento.updateMany({where:{agendamentoId:f.agendamento.id},data:{dataPagamento:new Date('2026-10-31T23:30:00Z')}})
    const summary=await financeiro.resumo(f.ctx,new URLSearchParams({data:'2026-10-31',mes:'10',ano:'2026'}))
    expect(summary.faturamentoBruto).toBe(200);expect(summary.mes.faturamentoBruto).toBe(200)
    expect((await financeiro.resumo(f.ctx,new URLSearchParams({data:'2026-11-01',mes:'11',ano:'2026'}))).faturamentoBruto).toBe(0)
    await financeiro.fecharCaixa(f.ctx,'2026-10-31',randomUUID())
    await expect(financeiro.fecharCaixa(f.ctx,'2026-10-31',randomUUID())).rejects.toThrow()
  })
  it('FIN-B/FIN-PREVIEW: POST /api/atendimentos/previa has zero side effects, rejects stale expectedPreviewVersion with 409 PREVIEW_SUPERADA, and returns confirmed replay even after catalog mutation',async()=>{
    const f=await fixture()
    const headers={'content-type':'application/json','x-salon-id':f.ctx.salonId,'x-user-id':f.ctx.userId,'x-user-role':f.ctx.role}
    const previewRes=await POST_PREVIA(new Request('http://localhost/api/atendimentos/previa',{method:'POST',headers,body:JSON.stringify({agendamentoId:f.agendamento.id,formaPagamento:'pix',valorGorjeta:30,fornecedorPrincipalId:f.parceiro.id,assistenteId:f.assistente.id,taxaAssistente:15})}))
    expect(previewRes.status).toBe(200)
    expect(previewRes.headers.get('cache-control')).toContain('no-store')
    const preview=await previewRes.json()
    expect(preview).toMatchObject({agendamentoId:f.agendamento.id,unit:'BRL',valorServicos:200,valorGorjeta:30,valorTotal:230,descontoAplicado:0,distribuicao:{salao:60}})
    expect(typeof preview.previewVersion).toBe('string')
    expect(await db.pagamento.count({where:{agendamentoId:f.agendamento.id}})).toBe(0)
    expect(await db.idempotentOperation.count({where:{salonId:f.salon.id}})).toBe(0)

    // Mutate catalog price before closing -> stale previewVersion must fail with 409 PREVIEW_SUPERADA and 0 writes
    await db.servico.update({where:{id:f.servico.id},data:{precoBase:220}})
    const staleCloseRes=await POST(new Request('http://localhost/api/atendimentos/fechar',{method:'POST',headers:{...headers,'idempotency-key':randomUUID()},body:JSON.stringify({agendamentoId:f.agendamento.id,formaPagamento:'pix',valorGorjeta:30,fornecedorPrincipalId:f.parceiro.id,assistenteId:f.assistente.id,taxaAssistente:15,expectedPreviewVersion:preview.previewVersion})}))
    expect(staleCloseRes.status).toBe(409)
    expect(await staleCloseRes.json()).toMatchObject({code:'PREVIEW_SUPERADA'})
    expect(await db.pagamento.count({where:{agendamentoId:f.agendamento.id}})).toBe(0)

    // Obtain fresh preview and close with new expectedPreviewVersion
    const freshPreview=await financeiro.previaFechamento(f.ctx,{agendamentoId:f.agendamento.id,formaPagamento:'pix',valorGorjeta:30,fornecedorPrincipalId:f.parceiro.id,assistenteId:f.assistente.id,taxaAssistente:15})
    expect(freshPreview.valorTotal).toBe(250)
    const opId=randomUUID()
    const closeInput={agendamentoId:f.agendamento.id,formaPagamento:'pix',valorGorjeta:30,fornecedorPrincipalId:f.parceiro.id,assistenteId:f.assistente.id,taxaAssistente:15,expectedPreviewVersion:freshPreview.previewVersion}
    const confirmed=await financeiro.fechar(f.ctx,closeInput,opId)
    expect(confirmed.valorTotal).toBe(250)

    // Mutate catalog again AFTER confirmation -> replay of opId must return original receipt without 409
    await db.servico.update({where:{id:f.servico.id},data:{precoBase:300}})
    const replay=await financeiro.fechar(f.ctx,closeInput,opId)
    expect(replay).toEqual(confirmed)
  })
  it('AC-01.1: application orchestrates closing, repasse, reversal, expense and cash closing through pure FinanceiroTx port without Prisma', async () => {
    const writes: { payments: PaymentWrite[]; credits: Array<{ profId: string; amount: number }>; ledgers: LedgerWrite[]; cashClosings: Array<{ date: Date; totalCentavos: number }> } = {
      payments: [],
      credits: [],
      ledgers: [],
      cashClosings: [],
    }
    const closingSnapshot: ClosingSnapshot = {
      id: 'ag-fake-1',
      salonId: 'salon-fake-1',
      status: 'agendado',
      profissional: { id: 'prof-exec', salonId: 'salon-fake-1', nome: 'Joana', tipoVinculo: 'comissionada', geraFinanceiro: true, ativo: true },
      cliente: { id: 'cli-1', salonId: 'salon-fake-1', nome: 'Ana' },
      servico: {
        id: 'srv-1',
        salonId: 'salon-fake-1',
        nome: 'Corte',
        precoBase: 200,
        duracaoMinutos: 60,
        reguas: [{ id: 'r-1', nome: 'Padrao', percentualA: 30, percentualB: 20, percentualC: 50 }],
      },
      adicionais: [],
    }
    let balance = 100
    const fakeTx: FinanceiroTx = {
      salonTimeZone: async () => 'America/Sao_Paulo',
      activeIdentity: async userId => ({ userId, salonId: 'salon-fake-1', papel: 'gestor', profissionalId: null, professionalSalonId: null, professionalActive: null }),
      loadClosing: async () => closingSnapshot,
      writeTechnicalNote: async () => {},
      closingProfessionalAmount: async () => undefined,
      activeProfessionalIds: async ids => ids,
      loadBalance: async profId => ({ profissionalId: profId, nome: 'Joana', saldoAPagar: balance }),
      loadLedger: async id => ({
        id,
        salonId: 'salon-fake-1',
        agendamentoId: null,
        profissionalId: 'prof-exec',
        tipoMovimento: 'pagamento_profissional',
        descricao: 'Repasse: Joana',
        valor: -40,
        estornoDeId: null,
      }),
      findReversal: async () => null,
      markFinalized: async () => true,
      writePayment: async v => { writes.payments.push(v) },
      writeCommissions: async () => {},
      creditBalance: async (profId, amount) => { writes.credits.push({ profId, amount }) },
      changeBalance: async (_profId, delta) => { balance += delta; return true },
      appendLedger: async v => { writes.ledgers.push(v); return { id: `led-${writes.ledgers.length}`, valor: v.valor } },
      listLedgerForClosing: async () => [{ valor: 230 }, { valor: -50 }],
      createCashClosing: async (date, totalCentavos) => { writes.cashClosings.push({ date, totalCentavos }); return { id: 'caixa-1' } },
    }
    const factory: IFinanceiroCommandsFactory = {
      forActor: () => ({
        execute: async <R>(_cmd: DurableCommand, codec: ReceiptCodec<R>, cb: OperationCallbacks<FinanceiroTx, R>) => {
          await cb.authorize(fakeTx)
          const outcome = await cb.mutate(fakeTx)
          return codec.decode(codec.encode(outcome.result))
        },
        run: async work => work(fakeTx),
      }),
    }
    const app = new FinanceiroUseCases({} as IFinanceiroRepository, factory, { now: () => new Date('2026-10-27T12:00:00.000Z') })
    const ctx = { salonId: 'salon-fake-1', userId: 'u-1', role: 'gestor' as const, profissionalId: null }

    const closed = await app.fechar(ctx, {
      agendamentoId: 'ag-fake-1',
      formaPagamento: 'pix',
      valorGorjeta: 30,
      fornecedorPrincipalId: 'prof-forn',
      assistenteId: 'prof-assist',
      taxaAssistente: 15,
    }, 'op-fake-close')
    expect(closed.comissao).toEqual({ fatiaA: 60, fatiaB: 40, fatiaC: 100, totalProfissional: 170, lucroSalao: 60 })
    expect(writes.credits).toEqual([
      { profId: 'prof-forn', amount: 40 },
      { profId: 'prof-exec', amount: 115 },
      { profId: 'prof-assist', amount: 15 },
    ])

    const paid = await app.pagar(ctx, { profissionalId: 'prof-exec', valor: 40 }, 'op-fake-pay')
    expect(paid).toEqual({ profissional: 'Joana', valorRepasse: 40, saldoRestante: 60 })

    const reversed = await app.estornar(ctx, 'led-orig', 'op-fake-rev')
    expect(reversed.valor).toBe(40)

    const exp = await app.despesa(ctx, { valor: 25.5, descricao: 'Café' }, 'op-fake-exp')
    expect(exp.valor).toBe(-25.5)

    const cash = await app.fecharCaixa(ctx, '2026-10-27', 'op-fake-cash')
    expect(cash.totalCentavos).toBe(18000)
  })
  it('AC-01.5: induced failure after payment write rolls back payment, commissions, balance, ledger and receipt in PostgreSQL', async () => {
    const f = await fixture()
    const opId = randomUUID()
    // Induce failure inside writeCommissions via invalid FK on assistente after markFinalized
    await expect(
      financeiro.fechar(f.ctx, {
        agendamentoId: f.agendamento.id,
        formaPagamento: 'pix',
        assistenteId: 'non-existent-prof-id',
        taxaAssistente: 10,
      }, opId),
    ).rejects.toThrow()
    expect(await db.pagamento.count({ where: { agendamentoId: f.agendamento.id } })).toBe(0)
    expect(await db.comissao.count({ where: { agendamentoId: f.agendamento.id } })).toBe(0)
    expect(await db.ledger.count({ where: { salonId: f.salon.id } })).toBe(0)
    expect(await db.idempotentOperation.count({ where: { salonId: f.salon.id, operationId: opId } })).toBe(0)
  })
})
