// ============================================
// Testes de Integração — Fluxo AGENDADO → FINALIZADO
// Chama o Use Case diretamente (sem HTTP).
// Cria dados reais no banco SQLite.
// ============================================

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { db } from '@/lib/db';
import { FecharAtendimentoUseCase } from '@/application/usecases/FecharAtendimentoUseCase';
import { PrismaAgendamentoRepository } from '@/infrastructure/repositories/AgendamentoRepository';
import { PrismaReguaRepository } from '@/infrastructure/repositories/ReguaRepository';
import { PrismaComissaoWriter } from '@/infrastructure/repositories/ComissaoWriter';
import { PrismaPagamentoWriter } from '@/infrastructure/repositories/PagamentoWriter';
import { PrismaSaldoProfissionalUpdater } from '@/infrastructure/repositories/SaldoProfissionalUpdater';

let salonId: string;
let profissionalId: string;
let clienteId: string;
let servicoId: string;
let reguaId: string;
let agendamentoId: string;
let useCase: FecharAtendimentoUseCase;

async function criarCenario() {
  const salon = await db.salon.create({
    data: { nome: 'Salão Teste', slug: `salao-teste-${Date.now()}`, tema: 'day' },
  });
  salonId = salon.id;

  const prof = await db.profissional.create({
    data: { salonId, nome: 'Maria (teste)', tipoVinculo: 'comissionada', geraFinanceiro: true },
  });
  profissionalId = prof.id;

  const cliente = await db.cliente.create({
    data: { salonId, nome: 'Ana (teste)', telefone: '11999999999' },
  });
  clienteId = cliente.id;

  const servico = await db.servico.create({
    data: { salonId, nome: 'Unha em Gel (teste)', precoBase: 100, duracaoMinutos: 60 },
  });
  servicoId = servico.id;

  const regua = await db.reguaComissao.create({
    data: { servicoId, nome: 'Preço Cheio', percentualA: 20, percentualB: 20, percentualC: 60 },
  });
  reguaId = regua.id;

  const agendamento = await db.agendamento.create({
    data: { salonId, clienteId, profissionalId, servicoId, dataHora: new Date(), status: 'agendado' },
  });
  agendamentoId = agendamento.id;

  useCase = new FecharAtendimentoUseCase(
    new PrismaAgendamentoRepository(),
    new PrismaReguaRepository(),
    new PrismaComissaoWriter(),
    new PrismaPagamentoWriter(),
    new PrismaSaldoProfissionalUpdater(),
  );
}

async function limparCenario() {
  if (!salonId) return;
  await db.comissaoBeneficiario.deleteMany({ where: { comissao: { agendamento: { salonId } } } });
  await db.comissao.deleteMany({ where: { agendamento: { salonId } } });
  await db.pagamento.deleteMany({ where: { agendamento: { salonId } } });
  await db.ledger.deleteMany({ where: { salonId } });
  await db.saldoProfissional.deleteMany({ where: { profissional: { salonId } } });
  await db.agendamento.deleteMany({ where: { salonId } });
  await db.reguaComissao.deleteMany({ where: { servico: { salonId } } });
  await db.servico.deleteMany({ where: { salonId } });
  await db.profissional.deleteMany({ where: { salonId } });
  await db.cliente.deleteMany({ where: { salonId } });
  await db.salon.deleteMany({ where: { id: salonId } });
}

describe.skip('Integração: AGENDADO → FINALIZADO (requer DB real — rodar manualmente)', () => {
  beforeAll(async () => { await criarCenario(); }, 15000);
  afterAll(async () => { await limparCenario(); }, 15000);

  it('fecha atendimento e calcula comissão 3 vias (salão fornece)', async () => {
    const resultado = await useCase.execute({
      agendamentoId,
      reguaId,
      formaPagamento: 'pix',
      valorTotal: 100,
      valorGorjeta: 0,
    });

    expect(resultado.sucesso).toBe(true);
    expect(resultado.faturamento).toBe(100);
    expect(resultado.lucroSalao).toBe(40);
    expect(resultado.profissionaisCredito[profissionalId]).toBe(60);
  });

  it('agendamento tem status finalizado', async () => {
    const ag = await db.agendamento.findUnique({ where: { id: agendamentoId } });
    expect(ag?.status).toBe('finalizado');
  });

  it('pagamento registrado', async () => {
    const pgs = await db.pagamento.findMany({ where: { agendamentoId } });
    expect(pgs.length).toBe(1);
    expect(pgs[0].formaPagamento).toBe('pix');
    expect(pgs[0].valorTotal).toBe(100);
  });

  it('comissão gravada com beneficiários em R$ (imutável)', async () => {
    const comissoes = await db.comissao.findMany({
      where: { agendamentoId },
      include: { beneficiarios: true },
    });
    expect(comissoes.length).toBe(1);
    expect(comissoes[0].valorItem).toBe(100);
    expect(comissoes[0].reguaNome).toBe('Preço Cheio');

    const salao = comissoes[0].beneficiarios.find(b => b.tipo === 'salao');
    const execucao = comissoes[0].beneficiarios.find(b => b.tipo === 'execucao');

    expect(salao?.valor).toBe(40);
    expect(execucao?.valor).toBe(60);
    expect(execucao?.profissionalId).toBe(profissionalId);
    // Sem beneficiário produto (salão forneceu)
    expect(comissoes[0].beneficiarios.find(b => b.tipo === 'produto')).toBeUndefined();
  });

  it('ledger registrado (receita + comissão profissional)', async () => {
    const ledger = await db.ledger.findMany({
      where: { agendamentoId },
      orderBy: { createdAt: 'asc' },
    });
    expect(ledger.length).toBeGreaterThanOrEqual(2);

    const receita = ledger.find(l => l.tipoMovimento === 'receita');
    expect(receita?.valor).toBe(100);

    const comissao = ledger.find(l => l.tipoMovimento === 'comissao_profissional');
    expect(comissao?.valor).toBe(60);
    expect(comissao?.profissionalId).toBe(profissionalId);
  });

  it('saldo do profissional atualizado', async () => {
    const saldo = await db.saldoProfissional.findUnique({ where: { profissionalId } });
    expect(saldo).not.toBeNull();
    expect(saldo?.saldoAPagar).toBe(60);
  });

  it('não permite fechar o mesmo agendamento duas vezes', async () => {
    const resultado = await useCase.execute({
      agendamentoId,
      reguaId,
      formaPagamento: 'pix',
      valorTotal: 100,
      valorGorjeta: 0,
    });
    expect(resultado.sucesso).toBe(false);
    expect(resultado.mensagem).toContain('finalizado');
  });
});