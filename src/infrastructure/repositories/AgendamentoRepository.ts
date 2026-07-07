// ============================================
// Infrastructure — Agendamento Repository
// Implementa o port. Usa Prisma internamente.
// Toda leitura passa por aqui.
// ============================================

import { db } from '@/lib/db';
import type { AgendamentoRepository, DadosAgendamento, DadosAdicional } from '@/application/ports';

export class PrismaAgendamentoRepository implements AgendamentoRepository {
  async buscarPorId(id: string): Promise<DadosAgendamento | null> {
    const agendamento = await db.agendamento.findUnique({
      where: { id },
      include: {
        servico: true,
        profissional: true,
        cliente: true,
      },
    });

    if (!agendamento) return null;

    return {
      id: agendamento.id,
      salonId: agendamento.salonId,
      status: agendamento.status,
      servicoId: agendamento.servicoId,
      servicoNome: agendamento.servico.nome,
      precoBase: agendamento.servico.precoBase,
      profissionalId: agendamento.profissionalId,
      profissionalNome: agendamento.profissional.nome,
      profissionalTipoVinculo: agendamento.profissional.tipoVinculo,
      profissionalGeraFinanceiro: agendamento.profissional.geraFinanceiro,
      clienteId: agendamento.clienteId,
      clienteNome: agendamento.cliente.nome,
    };
  }

  async buscarAdicionais(agendamentoId: string): Promise<DadosAdicional[]> {
    const vinculos = await db.agendamentoAdicional.findMany({
      where: { agendamentoId },
      include: {
        adicional: true,
      },
    });

    return vinculos.map(v => ({
      id: v.id,
      adicionalId: v.adicionalId,
      adicionalNome: v.adicional.nome,
      adicionalPreco: v.adicional.preco,
      adicionalDuracao: v.adicional.duracaoMinutos,
      adicionalModoComissao: v.adicional.modoComissao,
      adicionalValorFixo: v.adicional.valorFixo,
      profissionalId: v.profissionalId,
      fornecedorId: v.fornecedorId,
    }));
  }

  async atualizarStatus(id: string, status: string): Promise<void> {
    await db.agendamento.update({
      where: { id },
      data: { status },
    });
  }
}