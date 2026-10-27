/**
 * Guarda arquitetural — fechamento financeiro tem uma unica fonte operacional.
 *
 * A fachada modular orquestra a transacao real e delega a regra
 * de calculo ao ComissionEngine. Nao deve existir um use case paralelo de
 * fechamento com comportamento divergente.
 */

import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()

describe('fonte unica do fechamento financeiro', () => {
  it('rota de fechamento usa o ComissionEngine como regra centralizada', () => {
    const route = readFileSync(
      join(root, 'src/app/api/atendimentos/fechar/route.ts'),
      'utf8',
    )

    expect(route).toContain("@/modules/financeiro")
    const useCase = readFileSync(
      join(root, 'src/modules/financeiro/application/use-cases/FinanceiroUseCases.ts'),
      'utf8',
    )
    expect(useCase).toContain("../../domain/comissao/ComissionEngine")
    expect(useCase).toContain('calculate(items)')
    expect(existsSync(join(root,'src/lib/calcFatias.ts'))).toBe(false)
  })

  it('nao existe FecharAtendimentoUseCase paralelo ao fluxo real', () => {
    expect(existsSync(join(root, 'src/application/usecases/FecharAtendimentoUseCase.ts'))).toBe(false)
    expect(existsSync(join(root, 'src/infrastructure/factory.ts'))).toBe(false)
  })
})
