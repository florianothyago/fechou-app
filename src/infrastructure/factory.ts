// ============================================
// Infrastructure — Fábrica de dependências
// Desacopla a API Route dos implementadores concretos.
// ============================================

import { FecharAtendimentoUseCase } from '@/application/usecases/FecharAtendimentoUseCase';
import { PrismaAgendamentoRepository } from './repositories/AgendamentoRepository';
import { PrismaReguaRepository } from './repositories/ReguaRepository';
import { PrismaComissaoWriter } from './repositories/ComissaoWriter';
import { PrismaPagamentoWriter } from './repositories/PagamentoWriter';
import { PrismaSaldoProfissionalUpdater } from './repositories/SaldoProfissionalUpdater';

let _useCase: FecharAtendimentoUseCase | null = null;

export function getFecharAtendimentoUseCase(): FecharAtendimentoUseCase {
  if (!_useCase) {
    _useCase = new FecharAtendimentoUseCase(
      new PrismaAgendamentoRepository(),
      new PrismaReguaRepository(),
      new PrismaComissaoWriter(),
      new PrismaPagamentoWriter(),
      new PrismaSaldoProfissionalUpdater(),
    );
  }
  return _useCase;
}