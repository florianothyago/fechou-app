/**
 * Integracao — fluxo financeiro principal com SQLite real.
 * agenda -> fechamento -> comissao -> saldo -> repasse.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

let tmpDir = ''
let db: any
let fecharPost: (request: Request) => Promise<Response>
let pagarPost: (request: Request) => Promise<Response>

function jsonRequest(url: string, body: Record<string, unknown>, headers: Record<string, string> = {}) {
  return new Request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })
}

beforeAll(async () => {
  tmpDir = mkdtempSync(join(tmpdir(), 'fechou-financeiro-'))
  const dbPath = join(tmpDir, 'test.db')
  const databaseUrl = `file:${dbPath}`
  process.env.DATABASE_URL = databaseUrl

  execFileSync(
    './node_modules/.bin/prisma',
    ['generate', '--schema', 'prisma/schema.prisma'],
    {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: databaseUrl },
      stdio: 'pipe',
    },
  )

  const migration = readFileSync(
    join(process.cwd(), 'prisma/migrations/20260702153637_init/migration.sql'),
    'utf8',
  )
  const sql = migration.replace(
    /CREATE TABLE "ledger" \(([\s\S]*?)\);/,
    (statement) => statement.replace('"agendamento_id" TEXT NOT NULL', '"agendamento_id" TEXT'),
  )
  execFileSync('/usr/bin/sqlite3', [dbPath], { input: sql })

  db = (await import('@/lib/db')).db
  fecharPost = (await import('@/app/api/atendimentos/fechar/route')).POST
  pagarPost = (await import('@/app/api/saldos/pagar/route')).POST
}, 30000)

afterAll(async () => {
  await db?.$disconnect()
  if (tmpDir) rmSync(tmpDir, { recursive: true, force: true })
})

describe('fluxo financeiro principal', () => {
  it('fecha atendimento, credita saldo e registra repasse manual sem agendamento fake', async () => {
    const sufixo = Date.now()
    const salon = await db.salon.create({
      data: { nome: 'Salao Integracao', slug: `salao-integracao-${sufixo}` },
    })
    const profissional = await db.profissional.create({
      data: {
        salonId: salon.id,
        nome: 'Joana',
        tipoVinculo: 'comissionada',
        geraFinanceiro: true,
      },
    })
    const cliente = await db.cliente.create({
      data: { salonId: salon.id, nome: 'Maria', telefone: '11999999999' },
    })
    const servico = await db.servico.create({
      data: { salonId: salon.id, nome: 'Corte', precoBase: 100, duracaoMinutos: 60 },
    })
    await db.reguaComissao.create({
      data: { servicoId: servico.id, nome: 'Preco Cheio', percentualA: 20, percentualB: 20, percentualC: 60 },
    })
    const agendamento = await db.agendamento.create({
      data: {
        salonId: salon.id,
        clienteId: cliente.id,
        profissionalId: profissional.id,
        servicoId: servico.id,
        dataHora: new Date('2026-07-10T09:00:00'),
        status: 'agendado',
      },
    })

    const fecharRes = await fecharPost(jsonRequest(
      'http://localhost:3000/api/atendimentos/fechar',
      { agendamentoId: agendamento.id, formaPagamento: 'pix' },
      { 'x-salon-id': salon.id },
    ))

    expect(fecharRes.status).toBe(200)
    const fecharData = await fecharRes.json()
    expect(fecharData.valorTotal).toBe(100)
    expect(fecharData.comissao.fatiaA).toBe(40)
    expect(fecharData.comissao.fatiaB).toBe(0)
    expect(fecharData.comissao.fatiaC).toBe(60)
    expect(fecharData.comissao.totalProfissional).toBe(60)

    const agendamentoFinalizado = await db.agendamento.findUnique({ where: { id: agendamento.id } })
    expect(agendamentoFinalizado?.status).toBe('finalizado')

    const pagamentos = await db.pagamento.findMany({ where: { agendamentoId: agendamento.id } })
    expect(pagamentos).toHaveLength(1)
    expect(pagamentos[0].valorTotal).toBe(100)
    expect(pagamentos[0].valorServicos).toBe(100)

    const comissoes = await db.comissao.findMany({
      where: { agendamentoId: agendamento.id },
      include: { beneficiarios: true },
    })
    expect(comissoes).toHaveLength(1)
    expect(comissoes[0].beneficiarios.find((b: any) => b.tipo === 'salao')?.valor).toBe(40)
    expect(comissoes[0].beneficiarios.find((b: any) => b.tipo === 'produto')).toBeUndefined()
    expect(comissoes[0].beneficiarios.find((b: any) => b.tipo === 'execucao')?.valor).toBe(60)

    const saldo = await db.saldoProfissional.findUnique({ where: { profissionalId: profissional.id } })
    expect(saldo?.saldoAPagar).toBe(60)

    const pagarRes = await pagarPost(jsonRequest(
      'http://localhost:3000/api/saldos/pagar',
      { profissionalId: profissional.id, valor: 25 },
      { 'x-salon-id': salon.id },
    ))

    expect(pagarRes.status).toBe(200)
    expect((await pagarRes.json()).saldoRestante).toBe(35)

    const saldoDepois = await db.saldoProfissional.findUnique({ where: { profissionalId: profissional.id } })
    expect(saldoDepois?.saldoAPagar).toBe(35)

    const repasse = await db.ledger.findFirst({
      where: { salonId: salon.id, tipoMovimento: 'pagamento_profissional' },
    })
    expect(repasse).not.toBeNull()
    expect(repasse?.agendamentoId).toBeNull()
    expect(repasse?.valor).toBe(-25)
  })
})
