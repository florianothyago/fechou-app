import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import { catalogo } from '@/modules/catalogo'
import { despesasV3, financeiro } from '@/modules/financeiro'
import { DespesasV3 } from '@/modules/financeiro/application/use-cases/DespesasV3'
import { PrismaDespesasV3 } from '@/modules/financeiro/infrastructure/PrismaDespesasV3'
import { GET as monthGet } from '@/app/api/financeiro/mes/route'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { cleanupSalon, financialFixture, professionalActorFixture } from '../helpers/postgres-fixtures'

const salons: string[] = []
async function fixture() { const f = await financialFixture(); salons.push(f.salon.id); return f }
const recurrence = (descricao: string, diaDoMes = 1) => ({ descricao, valor: 123.47, diaDoMes, origem: 'pix', ativa: true, categoria: 'Outros' })
const processor = (date: string) => new DespesasV3(new PrismaDespesasV3(), () => new Date(date))
const headers = (ctx: TenantRequestContext) => ({ 'x-salon-id': ctx.salonId, 'x-user-id': ctx.userId, 'x-user-role': ctx.role, ...(ctx.profissionalId ? { 'x-profissional-id': ctx.profissionalId } : {}) })

/** Independent state-machine CSV reader: handles quoted separators, quotes and multiline cells. */
function readCSV(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, ''), rows: string[][] = []
  let row: string[] = [], cell = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '"') {
      if (quoted && text[i + 1] === '"') { cell += '"'; i++ }
      else quoted = !quoted
    } else if (!quoted && c === ';') { row.push(cell); cell = '' }
    else if (!quoted && c === '\r' && text[i + 1] === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; i++ }
    else cell += c
  }
  if (quoted) throw new Error('CSV contém aspas abertas')
  row.push(cell); rows.push(row)
  return rows
}

describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION !== '1')('QAX-03: recorrência concorrente e CSV real', () => {
  afterAll(async () => { for (const id of salons) await cleanupSalon(id); await db.$disconnect() })

  it('REC-01: dois processadores e repetição criam uma despesa/evento por mês', async () => {
    const f = await fixture(), other = await fixture()
    const r = await despesasV3.salvarRecorrente(f.ctx, recurrence('Recorrência concorrente QA'))
    await despesasV3.salvarRecorrente(other.ctx, recurrence('Não processar outro salão'))
    const app = processor('2026-11-30T12:00:00Z')
    const results = await Promise.all([app.processar(f.salon.id), app.processar(f.salon.id)])
    expect(results.map(r => r.criadas).sort()).toEqual([0, 1])
    expect(await app.processar(f.salon.id)).toEqual({ criadas: 0, competencia: '2026-11' })
    const rows = await db.$queryRaw<Array<{ recorrente_id: string; competencia: string; valor_centavos: number }>>`
      SELECT recorrente_id, competencia, valor_centavos FROM despesas WHERE salon_id = ${f.salon.id}`
    expect(rows).toEqual([{ recorrente_id: r.id, competencia: '2026-11', valor_centavos: 12347 }])
    expect(await db.domainEventOutbox.count({ where: { salonId: f.salon.id, eventType: 'despesa.lancada' } })).toBe(1)
    const [persisted] = await db.$queryRaw<Array<{ result: { version: number; despesaId: string }; payload: { valorCentavos: number }; actor_id: string }>>`
      SELECT o.result, e.payload, o.actor_id FROM idempotent_operations o
      JOIN domain_event_outbox e USING (salon_id, operation_scope, operation_id)
      WHERE o.salon_id = ${f.salon.id} AND o.operation_scope = 'despesa:lancar'`
    expect(persisted.result.version).toBe(1)
    expect(persisted.result.despesaId).toBeTruthy()
    expect(persisted.payload.valorCentavos).toBe(12347)
    expect(persisted.actor_id).toBe('system:recorrentes')
    expect(await db.despesa.count({ where: { salonId: other.salon.id } })).toBe(0)
    expect(await db.domainEventOutbox.count({ where: { salonId: other.salon.id } })).toBe(0)
  })

  it('REC-02: falha na segunda despesa reverte a primeira e seu evento; retentativa não duplica', async () => {
    const f = await fixture()
    await despesasV3.salvarRecorrente(f.ctx, recurrence('Primeira válida', 1))
    const bad = await despesasV3.salvarRecorrente(f.ctx, recurrence('Segunda inválida', 2))
    // Corrupt only owned fixture data after valid creation to exercise a failure inside the SQL transaction.
    await db.despesaRecorrente.update({ where: { id: bad.id }, data: { categoria: 'Categoria removida QA' } })
    const app = processor('2026-11-30T12:00:00Z')
    await expect(app.processar(f.salon.id)).rejects.toThrow('Categoria não cadastrada')
    expect(await db.despesa.count({ where: { salonId: f.salon.id } })).toBe(0)
    expect(await db.domainEventOutbox.count({ where: { salonId: f.salon.id } })).toBe(0)
    expect(await db.idempotentOperation.count({ where: { salonId: f.salon.id } })).toBe(0)
    await despesasV3.salvarRecorrente(f.ctx, { ...recurrence('Segunda corrigida', 2), id: bad.id })
    expect(await app.processar(f.salon.id)).toEqual({ criadas: 2, competencia: '2026-11' })
    expect((await app.processar(f.salon.id)).criadas).toBe(0)
    expect(await db.despesa.count({ where: { salonId: f.salon.id } })).toBe(2)
    expect(await db.domainEventOutbox.count({ where: { salonId: f.salon.id, eventType: 'despesa.lancada' } })).toBe(2)
  })

  it('REC-03: dia31 em fevereiro, mês seguinte, variável e inativa preservam competência', async () => {
    const f = await fixture()
    const fixed = await despesasV3.salvarRecorrente(f.ctx, recurrence('Fixa dia31', 31))
    await despesasV3.salvarRecorrente(f.ctx, { ...recurrence('Variável', 1), valor: null })
    await despesasV3.salvarRecorrente(f.ctx, { ...recurrence('Inativa', 1), ativa: false })
    expect((await processor('2024-02-28T12:00:00Z').processar(f.salon.id)).criadas).toBe(0)
    expect((await processor('2024-02-29T12:00:00Z').processar(f.salon.id)).criadas).toBe(1)
    expect((await processor('2024-02-29T12:00:00Z').processar(f.salon.id)).criadas).toBe(0)
    expect((await processor('2024-03-31T12:00:00Z').processar(f.salon.id)).criadas).toBe(1)
    const rows = await db.despesa.findMany({ where: { salonId: f.salon.id }, orderBy: { competencia: 'asc' } })
    expect(rows.map(x => [x.recorrenteId, x.competencia, x.pagaEm?.toISOString().slice(0, 10), x.valorCentavos])).toEqual([
      [fixed.id, '2024-02', '2024-02-29', 12347], [fixed.id, '2024-03', '2024-03-31', 12347],
    ])
    const result = await despesasV3.listar(f.ctx, '2024-03')
    expect(result.lembretes).toHaveLength(1)
    expect(result.lembretes[0].descricao).toBe('Variável')
    expect(await db.domainEventOutbox.count({ where: { salonId: f.salon.id } })).toBe(2)
  })

  it('CSV-01/02: todas as células do CSV real conciliam JSON e SQL, com múltiplas executoras e estorno', async () => {
    const f = await fixture(), other = await fixture()
    const text = 'QA "aspas"; coluna\nsegunda linha'
    await db.profissional.update({ where: { id: f.profissional.id }, data: { nome: text } })
    const service = await catalogo.criarServico(f.ctx, { nome: text, precoBase: 140.12, duracaoMinutos: 60 })
    await catalogo.criarRegua(f.ctx, { tipo: 'servico', tipoId: service.id, nome: 'Régua CSV QA', percentualA: 30, percentualB: 20, percentualC: 50 })
    await db.agendamento.update({ where: { id: f.agendamento.id }, data: { dataHora: new Date('2026-11-05T10:00:00Z') } })
    const second = await db.agendamento.create({ data: { salonId: f.salon.id, clienteId: f.cliente.id, profissionalId: f.parceiro.id, servicoId: service.id, dataHora: new Date('2026-11-04T10:00:00Z') } })
    await financeiro.fechar(f.ctx, { agendamentoId: f.agendamento.id, formaPagamento: 'pix', valorGorjeta: 4.29 }, randomUUID())
    await financeiro.fechar(f.ctx, { agendamentoId: second.id, formaPagamento: 'dinheiro', valorGorjeta: 7.11 }, randomUUID())
    await financeiro.pagar(f.ctx, { profissionalId: f.profissional.id, valor: 20.47 }, randomUUID())
    const paid = await db.ledger.findFirstOrThrow({ where: { salonId: f.salon.id, tipoMovimento: 'pagamento_profissional' } })
    await financeiro.estornar(f.ctx, paid.id, randomUUID())
    await financeiro.pagar(f.ctx, { profissionalId: f.profissional.id, valor: 3.17 }, randomUUID())
    // Only owned ledger timestamps are fixed so this calendar test does not depend on execution month.
    await db.ledger.updateMany({ where: { salonId: f.salon.id }, data: { createdAt: new Date('2026-11-06T12:00:00Z') } })
    await despesasV3.criar(f.ctx, { descricao: text, valor: 12.34, origem: 'pix', tipo: 'fixa', competencia: '2026-11', pagaEm: '2026-11-06' })
    await despesasV3.criar(f.ctx, { descricao: 'Variável QA', valor: 5.67, origem: 'gaveta', tipo: 'variavel', competencia: '2026-11', pagaEm: '2026-11-06' })
    await financeiro.fechar(other.ctx, { agendamentoId: other.agendamento.id, formaPagamento: 'pix', valorGorjeta: 99 }, randomUUID())
    const [sums] = await db.$queryRaw<Array<{ servicos: number; gorjetas: number; recebido: number }>>`
      SELECT sum(p.valor_servicos)::int AS servicos, sum(p.valor_gorjeta)::int AS gorjetas, sum(p.valor_total)::int AS recebido
      FROM pagamentos p JOIN agendamentos a ON a.id = p.agendamento_id WHERE a.salon_id = ${f.salon.id}`
    expect(sums).toEqual({ servicos: 34012, gorjetas: 1140, recebido: 35152 })
    const request = (format = '') => new Request(`http://localhost/api/financeiro/mes?mes=2026-11${format}`, { headers: headers(f.ctx) })
    const jsonResponse = await monthGet(request()), csvResponse = await monthGet(request('&formato=csv'))
    expect(jsonResponse.status).toBe(200); expect(csvResponse.status).toBe(200)
    const json = await jsonResponse.json(), bytes = new Uint8Array(await csvResponse.arrayBuffer())
    const csv = new TextDecoder().decode(bytes)
    expect(json).toMatchObject({ faturamento: 340.12, comissoes: 170.06, gorjetas: 11.4, despesas: { fixa: 12.34, variavel: 5.67 }, resultado: 152.05, repassesPagos: 3.17, saldoPendente: 178.29, aluguelSublocadas: 0 })
    expect(json.porProfissional).toHaveLength(2)
    expect(csvResponse.headers.get('content-type')).toBe('text/csv; charset=utf-8')
    expect(csvResponse.headers.get('content-disposition')).toBe('attachment; filename="financeiro-2026-11.csv"')
    // Response.text()/TextDecoder strip a UTF-8 BOM; assert the actual wire bytes instead.
    expect([...bytes.slice(0, 3)]).toEqual([0xEF, 0xBB, 0xBF])
    const parsed = readCSV(csv)
    expect(parsed).toEqual([
      ['mes', 'faturamento', 'comissoes', 'gorjetas', 'aluguelSublocadas', 'despesasFixas', 'despesasVariaveis', 'resultado', 'repassesPagos', 'saldoPendente'],
      ['2026-11', '340.12', '170.06', '11.4', '0', '12.34', '5.67', '152.05', '3.17', '178.29'],
      [''], ['data', 'faturamento'],
      ...Array.from({ length: 30 }, (_, i) => [`2026-11-${String(i + 1).padStart(2, '0')}`, i === 3 ? '140.12' : i === 4 ? '200' : '0']),
    ])
    expect(parsed.slice(4)).toEqual(json.porDia.map((x: { data: string; faturamento: number }) => [x.data, String(x.faturamento)]))
    expect(parsed[1]).toEqual([json.mes, json.faturamento, json.comissoes, json.gorjetas, json.aluguelSublocadas, json.despesas.fixa, json.despesas.variavel, json.resultado, json.repassesPagos, json.saldoPendente].map(String))
    expect(csv).not.toContain(text)
    expect(readCSV('\uFEFF"coluna";"valor"\r\n"QA; \"\"texto\"\"\r\nlinha";"12.34"')).toEqual([['coluna', 'valor'], ['QA; "texto"\r\nlinha', '12.34']])
    const pro = await professionalActorFixture(f.salon.id, f.profissional.id)
    expect((await monthGet(new Request('http://localhost/api/financeiro/mes?mes=2026-11&formato=csv', { headers: headers(pro.ctx) }))).status).toBe(403)
  })
})
