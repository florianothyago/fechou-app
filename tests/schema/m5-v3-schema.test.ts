import { Prisma } from '@prisma/client'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
const model = (name: string) => Prisma.dmmf.datamodel.models.find(m => m.name === name)!
const field = (name: string, key: string) => model(name).fields.find(f => f.name === key)!
it('M5 preserva fechamento legado e representa valores e recorrência', () => {
  for (const name of ['FechamentoCaixaForma', 'AjusteCaixa', 'Despesa', 'DespesaRecorrente', 'RegraRepasse']) expect(model(name).fields.find(f => f.relationFromFields?.includes('salonId'))).toBeDefined()
  for (const name of ['trocoInicial', 'despesasGaveta', 'comandasAbertas', 'fechadoPor', 'fechadoEm']) expect(field('FechamentoCaixa', name).isRequired).toBe(false)
  for (const name of ['esperado', 'informado', 'diferenca']) expect(field('FechamentoCaixaForma', name).type).toBe('Int')
  expect(model('FechamentoCaixaForma').uniqueFields).toContainEqual(['fechamentoCaixaId', 'forma'])
  expect(model('Despesa').uniqueFields).toContainEqual(['salonId', 'recorrenteId', 'competencia'])
  expect(field('AjusteCaixa', 'valorCentavos').type).toBe('Int')
  expect(readFileSync('prisma/migrations/20261029000600_m5_v3_schema/migration.sql', 'utf8')).not.toMatch(/^\s*(?:UPDATE|INSERT|DROP)\b/im)
})
