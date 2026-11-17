// UI-FUND-02 B.5 / BR-PRO-004: serviços da profissional = habilitados ativos do salão,
// com execuções finalizadas. Habilitação criada pelo caminho da gestora (atualizarHabilitacoes).
import { afterAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import { atualizarHabilitacoes, catalogo } from '@/modules/catalogo'
import { financeiro } from '@/modules/financeiro'
import { cleanupSalon, financialFixture, professionalActorFixture } from '../helpers/postgres-fixtures'

const salons: string[] = []

describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION !== '1')('BR-PRO-004 serviços da profissional com PostgreSQL', () => {
  afterAll(async () => { for (const id of salons) await cleanupSalon(id); await db.$disconnect() })

  it('B1: sem habilitação a lista é vazia e o total do salão continua contando', async () => {
    const f = await financialFixture(); salons.push(f.salon.id)
    const { ctx } = await professionalActorFixture(f.salon.id, f.profissional.id)
    const r = await catalogo.listarServicosProfissional(ctx)
    expect(r).toEqual({ servicos: [], totalServicosSalao: 1 })
  })

  it('B2–B7, B17: habilitados ativos, só finalizados contam, sem outro salão; Perfil igual à tela', async () => {
    const f = await financialFixture(); salons.push(f.salon.id)
    const outro = await financialFixture(); salons.push(outro.salon.id)
    const { ctx } = await professionalActorFixture(f.salon.id, f.profissional.id)
    const nuncaFeito = await db.servico.create({ data: { salonId: f.salon.id, nome: 'Alisamento', precoBase: 89.9, duracaoMinutos: 90 } })
    const inativo = await db.servico.create({ data: { salonId: f.salon.id, nome: 'Inativo', precoBase: 10, duracaoMinutos: 30 } })
    const desabilitado = await db.servico.create({ data: { salonId: f.salon.id, nome: 'Escova', precoBase: 50, duracaoMinutos: 30 } })
    await atualizarHabilitacoes(f.ctx, f.profissional.id, { servicoIds: [f.servico.id, nuncaFeito.id, inativo.id] })
    await db.servico.update({ where: { id: inativo.id }, data: { ativo: false } })

    // B5: só finalizado conta; cancelado e em andamento não.
    const base = { salonId: f.salon.id, profissionalId: f.profissional.id, clienteId: f.cliente.id }
    await db.agendamento.update({ where: { id: f.agendamento.id }, data: { status: 'finalizado' } })
    await db.agendamento.create({ data: { ...base, servicoId: f.servico.id, dataHora: new Date('2026-10-01T12:00:00Z'), status: 'finalizado' } })
    await db.agendamento.create({ data: { ...base, servicoId: f.servico.id, dataHora: new Date('2026-10-02T12:00:00Z'), status: 'cancelado' } })
    await db.agendamento.create({ data: { ...base, servicoId: f.servico.id, dataHora: new Date('2026-10-03T12:00:00Z') } })
    // B3: executado, mas sem habilitação, não aparece.
    await db.agendamento.create({ data: { ...base, servicoId: desabilitado.id, dataHora: new Date('2026-10-04T12:00:00Z'), status: 'finalizado' } })
    // B6: habilitação de outro salão não vaza.
    await atualizarHabilitacoes(outro.ctx, outro.profissional.id, { servicoIds: [outro.servico.id] })

    const r = await catalogo.listarServicosProfissional(ctx)
    expect(r.servicos.map(s => [s.nome, s.totalExecucoes])).toEqual([['Alisamento', 0], ['Service', 2]])
    expect(r.servicos[0].precoBase).toBeCloseTo(89.9)
    expect(r.totalServicosSalao).toBe(3) // B4: inativo não conta

    // B7: sublocada usa o mesmo critério.
    await db.profissional.update({ where: { id: f.profissional.id }, data: { tipoVinculo: 'sublocada', geraFinanceiro: false } })
    expect((await catalogo.listarServicosProfissional(ctx)).servicos.map(s => s.nome)).toEqual(['Alisamento', 'Service'])

    // B17: Perfil mostra os mesmos serviços.
    const perfil = await financeiro.profissional(ctx) as { resumo: { servicosVinculados: { id: string }[] } }
    expect(perfil.resumo.servicosVinculados.map(s => s.id)).toEqual(r.servicos.map(s => s.id))
  })
})
