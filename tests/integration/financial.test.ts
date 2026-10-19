import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import { financeiro } from '@/modules/financeiro'
import { POST } from '@/app/api/atendimentos/fechar/route'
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
})
