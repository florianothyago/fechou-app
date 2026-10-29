import { Prisma } from '@prisma/client'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const models = Prisma.dmmf.datamodel.models
const model = (name: string) => models.find(m => m.name === name)!
const field = (name: string, key: string) => model(name).fields.find(f => f.name === key)!
const sql = readFileSync('prisma/migrations/20261029000400_m3_v3_schema/migration.sql', 'utf8')
describe('M3 schema', () => {
  it('associa cada tabela nova ao salão e não preenche dados antigos', () => {
    for (const name of ['ServicoFoto', 'ProfissionalServico', 'EscalaProfissional', 'ClienteCuidado', 'VerificacaoTelefone', 'LinkPessoalCliente', 'ListaEspera']) {
      expect(field(name, 'salonId').isRequired).toBe(true)
      expect(model(name).fields.find(f => f.relationFromFields?.includes('salonId'))).toBeDefined()
    }
    expect(sql).not.toMatch(/^\s*(?:INSERT|UPDATE|DROP)\b/im)
    expect(field('Servico', 'categoria').isRequired).toBe(false)
    expect(field('Cliente', 'criadoPor').isRequired).toBe(false)
  })
  it('preserva unicidades, código protegido e escala sem backfill', () => {
    expect(model('ServicoFoto').uniqueFields).not.toContainEqual(['servicoId', 'ordem'])
    expect(model('EscalaProfissional').uniqueFields).toContainEqual(['salonId', 'profissionalId', 'diaSemana'])
    expect(sql).toMatch(/"dia_semana" BETWEEN 0 AND 6/)
    expect(field('EscalaProfissional', 'abreMin').isRequired).toBe(false)
    expect(field('VerificacaoTelefone', 'tentativas').default).toBe(0)
    expect(model('VerificacaoTelefone').fields.some(f => f.name === 'clienteId')).toBe(false)
    expect(field('LinkPessoalCliente', 'tokenHash').isUnique).toBe(true)
    expect(field('ListaEspera', 'data').type).toBe('String')
  })
})
