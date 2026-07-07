// ============================================
// Infrastructure — Pagamento Writer
// ============================================

import { db } from '@/lib/db';
import type { PagamentoWriter } from '@/application/ports';

export class PrismaPagamentoWriter implements PagamentoWriter {
  async salvar(data: {
    agendamentoId: string;
    formaPagamento: string;
    valorTotal: number;
    valorServicos: number;
    valorGorjeta: number;
  }): Promise<void> {
    await db.pagamento.create({
      data: {
        agendamentoId: data.agendamentoId,
        formaPagamento: data.formaPagamento,
        valorTotal: data.valorTotal,
        valorServicos: data.valorServicos,
        valorGorjeta: data.valorGorjeta,
      },
    });
  }
}