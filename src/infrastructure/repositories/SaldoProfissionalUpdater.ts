// ============================================
// Infrastructure — Saldo Profissional Updater
// Upsert: cria se não existe, atualiza se existe.
// ============================================

import { db } from '@/lib/db';
import type { SaldoProfissionalUpdater } from '@/application/ports';

export class PrismaSaldoProfissionalUpdater implements SaldoProfissionalUpdater {
  async creditar(profissionalId: string, valor: number): Promise<void> {
    await db.saldoProfissional.upsert({
      where: { profissionalId },
      create: {
        profissionalId,
        saldoAPagar: valor,
      },
      update: {
        saldoAPagar: {
          increment: valor,
        },
      },
    });
  }
}