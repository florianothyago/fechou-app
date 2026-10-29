import { Prisma } from '@prisma/client'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
const model = (name: string) => Prisma.dmmf.datamodel.models.find(m => m.name === name)!
it('M7 isola integração, uso mensal e conversa por salão', () => {
  for (const name of ['IntegracaoSalao', 'UsoMensagemMensal', 'ConversaRobo']) expect(model(name).fields.find(f => f.relationFromFields?.includes('salonId'))).toBeDefined()
  expect(model('UsoMensagemMensal').uniqueFields).toContainEqual(['salonId', 'mes', 'categoria'])
  expect(model('ConversaRobo').uniqueFields).toContainEqual(['salonId', 'telefone'])
  const fields = model('IntegracaoSalao').fields.map(f => f.name)
  expect(fields).toContain('chaveRoboHash')
  expect(fields).toContain('segredoWebhookRef')
  expect(fields).not.toContain('segredoWebhook')
  expect(fields).not.toContain('chaveRobo')
  expect(readFileSync('prisma/migrations/20261029000800_m7_v3_schema/migration.sql', 'utf8')).not.toMatch(/^\s*(?:UPDATE|INSERT|DROP)\b/im)
})
