import { Prisma } from '@prisma/client'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
const model = (name: string) => Prisma.dmmf.datamodel.models.find(m => m.name === name)!
const field = (name: string, key: string) => model(name).fields.find(f => f.name === key)!
it('M6 adiciona modelos e metadados preservando mensagens existentes', () => {
  expect(model('ModeloMensagem').uniqueFields).toContainEqual(['salonId', 'tipo', 'canal'])
  expect(model('ModeloMensagem').fields.find(f => f.relationFromFields?.includes('salonId'))).toBeDefined()
  for (const name of ['emailDestino', 'categoriaMeta', 'modelo', 'variaveis', 'provedorMensagemId']) expect(field('MensagemDisparo', name).isRequired).toBe(false)
  expect(field('MensagemDisparo', 'canal').type).toBe('String')
  expect(field('MensagemDisparo', 'status').type).toBe('String')
  expect(field('MensagemDisparo', 'status').default).toBe('PENDENTE')
  expect(readFileSync('prisma/migrations/20261029000700_m6_v3_schema/migration.sql', 'utf8')).not.toMatch(/^\s*(?:UPDATE|INSERT|DROP)\b/im)
})
