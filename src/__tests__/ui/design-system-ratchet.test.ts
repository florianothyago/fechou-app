// UI-FUND-01 / DEC-031: catraca do front-end. Casos da §6 com fontes em memória
// e, por fim, comparação do repositório real com a linha de base.
import { describe, expect, it } from 'vitest'
import { analisar, comparar, lerBaseline, lerRepo, novaBaseline, relatorio } from '../../../scripts/ui-ratchet.mjs'

const conta = (path: string, src: string) => analisar(path, src).conta
const F = 'src/features/inicio/x.tsx'

describe('UI-FUND-01 §6 — casos de borda', () => {
  it('hex em comentário não conta; em literal conta', () => {
    expect(conta(F, '// cor #fff\n/* #000000 */ const a = 1')['UI-002']).toBe(0)
    expect(conta(F, "const a = '#907AD6'; const b = `#fff`")['UI-002']).toBe(2)
  })

  it('âncora com letras hex conta e ui-ratchet-ignore com motivo exclui', () => {
    expect(conta(F, '<a href="#add" />')['UI-002']).toBe(1)
    expect(conta(F, '// ui-ratchet-ignore UI-002: âncora\n<a href="#add" />')['UI-002']).toBe(0)
  })

  it('ui-ratchet-ignore sem motivo vira problema', () => {
    const rel = relatorio({ [F]: '// ui-ratchet-ignore UI-002\n<a href="#add" />' })
    expect(comparar(rel, novaBaseline(rel, null)).problemas).toEqual([`ui-ratchet-ignore sem motivo em ${F}:1`])
  })

  it('text-[length:var()] e text-[clamp()] não contam em UI-001', () => {
    expect(conta(F, "'text-[length:var(--x)] text-[clamp(1rem,2vw,3rem)]'")['UI-001']).toBe(0)
  })

  it('variantes contam: md:, hover:, [&>p]:', () => {
    const c = conta(F, "'md:text-[13px] hover:rounded-[18px] [&>p]:text-[12px] rounded-t-[1.5rem] text-[0.8em]'")
    expect(c['UI-001']).toBe(3)
    expect(c['UI-003']).toBe(2)
  })

  it('cn() condicional e template string contam', () => {
    expect(conta(F, "cn('a', cond && 'text-[13px]', `x ${y} text-[14px]`)")['UI-001']).toBe(2)
  })

  it('import type interno conta em UI-006 e entra no grafo de UI-007', () => {
    const r = analisar(F, "import type { X } from '@/features/agenda/model/agenda-model'")
    expect(r.conta['UI-006']).toBe(1)
    expect(r.arestas).toEqual(['agenda'])
  })

  it('import() dinâmico e next/dynamic contam', () => {
    expect(conta(F, "const P = dynamic(() => import('../agenda/painel'))")['UI-006']).toBe(1)
  })

  it('caminho relativo que cruza área é resolvido', () => {
    const r = analisar('src/features/inicio/sub/y.tsx', "import { a } from '../../agenda/x'")
    expect(r.conta['UI-006']).toBe(1)
    expect(r.arestas).toEqual(['agenda'])
  })

  it('fachada de outra área é permitida', () => {
    expect(conta(F, "import { A } from '@/features/agenda'\nimport { B } from '../agenda/index'")['UI-006']).toBe(0)
  })

  it('shared e components/v3 são permitidos', () => {
    expect(conta(F, "import { a } from '@/features/shared/query/x'\nimport { B } from '@/components/v3/b'")['UI-006']).toBe(0)
  })

  it('ciclo entre áreas é detectado', () => {
    const rel = relatorio({
      'src/features/inicio/a.ts': "import { x } from '@/features/agenda'",
      'src/features/agenda/b.ts': "import { y } from '@/features/inicio'",
    })
    expect(rel.cycles).toEqual(['agenda ↔ inicio'])
  })

  it('UI-008: camadas, fetch em screens e __tests__ de outra área', () => {
    expect(conta('src/features/inicio/components/c.tsx', "import { useX } from '../hooks/use-x'")['UI-008']).toBe(1)
    expect(conta('src/features/inicio/components/c.tsx', "import type { T } from '../api/t'")['UI-008']).toBe(0)
    expect(conta('src/features/inicio/components/c.tsx', "import { s } from '../api/t'")['UI-008']).toBe(1)
    expect(conta('src/features/inicio/components/c.tsx', "import { q } from '@/features/shared/query/q'")['UI-008']).toBe(1)
    expect(conta('src/features/inicio/model/m.ts', "import { useState } from 'react'")['UI-008']).toBe(1)
    expect(conta('src/features/inicio/screens/s.tsx', "const r = fetch('/api/x')")['UI-008']).toBe(2)
    expect(conta(F, "import { apoio } from '@/features/agenda/__tests__/apoio'")['UI-008']).toBe(1)
  })

  it('UI-004: .tsx acima de 400 linhas registra o tamanho', () => {
    expect(conta(F, 'x\n'.repeat(401))['UI-004']).toBe(402)
    expect(conta('src/features/inicio/x.ts', 'x\n'.repeat(500))['UI-004']).toBe(0)
  })

  it('arquivo renomeado com a mesma dívida: teste acusa, --write aceita', () => {
    const antes = relatorio({ 'src/features/inicio/a.tsx': "'text-[13px]'" })
    const depois = relatorio({ 'src/features/inicio/b.tsx': "'text-[13px]'" })
    const base = novaBaseline(antes, null)
    const cmp = comparar(depois, base)
    expect(cmp.aumentos).toHaveLength(1)
    expect(cmp.ganhos).toHaveLength(1)
    expect(() => novaBaseline(depois, base)).not.toThrow()
  })

  it('aumento de total exige --allow-increase com motivo gravado', () => {
    const base = novaBaseline(relatorio({ [F]: "''" }), null)
    const pior = relatorio({ [F]: "'text-[13px]'" })
    expect(() => novaBaseline(pior, base)).toThrow(/--allow-increase/)
    const nova = novaBaseline(pior, base, 'teste', '2026-11-17')
    expect(nova.aumentos).toEqual([{ data: '2026-11-17', motivo: 'teste', regras: ['UI-001: 0 → 1'] }])
  })

  it('baseline ausente ou inválida orienta a rodar --write', () => {
    expect(comparar(relatorio({}), null).problemas[0]).toMatch(/rode node scripts\/ui-ratchet.mjs --write/)
    expect(comparar(relatorio({}), { foo: 1 }).problemas).toHaveLength(1)
  })

  it('arquivo vazio ou só tipos não quebra', () => {
    expect(() => relatorio({ [F]: '', 'src/features/inicio/t.ts': 'export type A = { b: string }' })).not.toThrow()
  })
})

describe('UI-FUND-01 — repositório real contra a linha de base', () => {
  const rel = relatorio(lerRepo('.'))
  const cmp = comparar(rel, lerBaseline('.'))

  it('nenhuma exceção inválida', () => expect(cmp.problemas).toEqual([]))
  it('UI-001..004, UI-006..008: nenhuma dívida nova', () => expect(cmp.aumentos).toEqual([]))
  it('UI-005: todo ganho travado na linha de base', () => expect(cmp.ganhos).toEqual([]))
})
