// ============================================
// Infrastructure — Régua Repository
// ============================================

import { db } from '@/lib/db';
import type { ReguaRepository, DadosRegua } from '@/application/ports';

export class PrismaReguaRepository implements ReguaRepository {
  async buscarPorServicoId(servicoId: string): Promise<DadosRegua[]> {
    const reguas = await db.reguaComissao.findMany({
      where: { servicoId },
      orderBy: { nome: 'asc' },
    });

    return reguas.map(r => ({
      id: r.id,
      nome: r.nome,
      percentualA: r.percentualA,
      percentualB: r.percentualB,
      percentualC: r.percentualC,
    }));
  }

  async buscarPorAdicionalId(adicionalId: string): Promise<DadosRegua[]> {
    const reguas = await db.reguaComissaoAdicional.findMany({
      where: { adicionalId },
      orderBy: { nome: 'asc' },
    });

    return reguas.map(r => ({
      id: r.id,
      nome: r.nome,
      percentualA: r.percentualA,
      percentualB: r.percentualB,
      percentualC: r.percentualC,
    }));
  }
}