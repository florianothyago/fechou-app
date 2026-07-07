// ============================================
// Infrastructure — Comissao Writer
// Grava comissões + ledger em transação.
// Nunca INSERT solto — tudo dentro de uma função.
// ============================================

import { db } from '@/lib/db';
import type { ComissaoWriter } from '@/application/ports';
import type { ResultadoFecharAtendimento } from '@/domain/comissao/types';

export class PrismaComissaoWriter implements ComissaoWriter {
  async salvar(
    resultado: ResultadoFecharAtendimento,
    agendamentoId: string,
    salonId: string,
  ): Promise<void> {
    // TUDO dentro de uma transação — consistência garantida
    await db.$transaction(async (tx) => {
      // 1. Gravar comissões (cabeçalho + beneficiários)
      for (const comissao of resultado.comissoes) {
        const comissaoRecord = await tx.comissao.create({
          data: {
            agendamentoId,
            itemTipo: comissao.itemTipo,
            itemId: comissao.itemId,
            reguaNome: comissao.reguaNome,
            valorItem: comissao.valorItem,
          },
        });

        // Beneficiários dinâmicos (preparado pra 4ª via)
        for (const ben of comissao.beneficiarios) {
          if (ben.valor > 0) {
            await tx.comissaoBeneficiario.create({
              data: {
                comissaoId: comissaoRecord.id,
                tipo: ben.tipo,
                profissionalId: ben.profissionalId,
                valor: ben.valor,
              },
            });
          }
        }
      }

      // 2. Gravar Ledger — receita
      const receita = resultado.ledger.find(l => l.tipo === 'receita');
      if (receita && receita.valor > 0) {
        await tx.ledger.create({
          data: {
            salonId,
            agendamentoId,
            tipoMovimento: 'receita',
            descricao: receita.descricao,
            valor: receita.valor,
          },
        });
      }

      // 3. Gravar Ledger — comissões por profissional
      for (const entry of resultado.ledger) {
        if (entry.tipo === 'comissao_profissional' && entry.valor > 0 && entry.profissionalId) {
          await tx.ledger.create({
            data: {
              salonId,
              agendamentoId,
              tipoMovimento: 'comissao_profissional',
              descricao: entry.descricao,
              valor: entry.valor,
              profissionalId: entry.profissionalId,
            },
          });
        }
      }
    });
  }
}