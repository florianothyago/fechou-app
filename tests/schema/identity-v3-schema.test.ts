import { Prisma } from '@prisma/client'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const model = (name: string) => Prisma.dmmf.datamodel.models.find(m => m.name === name)!
const field = (name: string, key: string) => model(name).fields.find(f => f.name === key)!
const sql = readFileSync('prisma/migrations/20261029000200_identity_v3_schema/migration.sql', 'utf8')

describe('schema de identidade v3', () => {
  it('aplica os padrões definidos para configurações do salão', () => {
    const defaults = { janelaReservaDias: 60, antecedenciaReservaMin: 120, limiteCancelamentoLinkMin: 1440, trocoInicialCentavos: 0, aniversarioAtivo: false, listaEsperaAtiva: true, listaEsperaPrazoMin: 30 }
    for (const [key, value] of Object.entries(defaults)) expect(field('Salon', key).default).toEqual(value)
    expect(field('Salon', 'aniversarioTexto').isRequired).toBe(false)
  })
  it('preenche os papéis legados antes de exigir o campo e mantém a unicidade anterior', () => {
    expect(field('Usuario', 'papel').isRequired).toBe(true)
    expect(sql).toMatch(/CASE WHEN "profissional_id" IS NULL THEN 'gestor' ELSE 'profissional' END/)
    expect(sql.indexOf('UPDATE "usuarios"')).toBeLessThan(sql.indexOf('ALTER COLUMN "papel" SET NOT NULL'))
    expect(model('Usuario').uniqueFields).toContainEqual(['salonId', 'profissionalId'])
    expect(sql).not.toMatch(/DROP INDEX|DROP CONSTRAINT/i)
  })
  it('define horários e feriados por salão sem popular horários legados', () => {
    expect(model('HorarioFuncionamento').uniqueFields).toContainEqual(['salonId', 'diaSemana'])
    expect(model('Feriado').uniqueFields).toContainEqual(['salonId', 'data'])
    expect(field('HorarioFuncionamento', 'abreMin').isRequired).toBe(false)
    expect(field('HorarioFuncionamento', 'fechaMin').isRequired).toBe(false)
    expect(field('Feriado', 'fechado').default).toBe(true)
    expect(sql).toMatch(/"dia_semana" BETWEEN 0 AND 6/)
    expect(sql).not.toMatch(/INSERT\s+INTO\s+"horarios_funcionamento"/i)
  })
  it('mantém os registros de histórico com dados antes e depois e índice temporal', () => {
    expect(field('ConfiguracaoHistorico', 'antes').type).toBe('Json')
    expect(field('ConfiguracaoHistorico', 'depois').type).toBe('Json')
    expect(sql).toMatch(/ON "configuracao_historico"\("salon_id", "criado_em"\)/)
  })
})
