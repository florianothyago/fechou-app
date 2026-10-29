import { Prisma } from '@prisma/client'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('M4 registra anotação técnica e notificação vinculadas ao salão', () => {
  const models = Prisma.dmmf.datamodel.models
  for (const name of ['ClienteAnotacaoTecnica', 'NotificacaoEquipe']) {
    const model = models.find(m => m.name === name)!
    expect(model.fields.find(f => f.relationFromFields?.includes('salonId'))).toBeDefined()
    expect(model.fields.find(f => f.name === 'criadoEm')?.default).toEqual({ name: 'now', args: [] })
  }
  const sql = readFileSync('prisma/migrations/20261029000500_m4_v3_schema/migration.sql', 'utf8')
  for (const column of ['cliente_id', 'agendamento_id', 'autor_profissional_id', 'destinatario_usuario_id']) expect(sql).toContain(`FOREIGN KEY ("${column}")`)
  expect(sql).not.toMatch(/^\s*(?:UPDATE|INSERT|DROP)\b/im)
})
