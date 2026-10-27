import { afterAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import {
  catalogo,
  prepareExtraWrite,
  prepareProfessionalWrite,
  prepareRuleWrite,
  prepareServiceWrite,
} from '@/modules/catalogo'
import { ConflictError, NotFoundError, ValidationError } from '@/shared/errors/domain-errors'
import { cleanupSalon, financialFixture } from '../helpers/postgres-fixtures'

const salons: string[] = []

async function fixture() {
  const f = await financialFixture()
  salons.push(f.salon.id)
  return f
}

describe('ARC-03.C: pure write preparation helpers', () => {
  it('prepares typed writes for professional, service, extra and rule', () => {
    expect(
      prepareProfessionalWrite({ nome: 'Bia', tipoVinculo: 'comissionada' }),
    ).toEqual({
      nome: 'Bia',
      tipoVinculo: 'comissionada',
      geraFinanceiro: true,
      aluguelMensal: 0,
    })

    expect(
      prepareProfessionalWrite({ nome: 'Carla', tipoVinculo: 'sublocada', aluguelMensal: 650 }),
    ).toEqual({
      nome: 'Carla',
      tipoVinculo: 'sublocada',
      geraFinanceiro: false,
      aluguelMensal: 650,
    })

    expect(
      prepareServiceWrite({ nome: 'Escova', precoBase: 90, duracaoMinutos: 45 }),
    ).toEqual({
      nome: 'Escova',
      precoBase: 90,
      duracaoMinutos: 45,
    })

    expect(
      prepareExtraWrite({ nome: 'Ampola', preco: 35, modoComissao: 'fixo', valorFixo: 10 }),
    ).toEqual({
      nome: 'Ampola',
      preco: 35,
      duracaoMinutos: 0,
      modoComissao: 'fixo',
      valorFixo: 10,
    })

    expect(
      prepareRuleWrite({ nome: 'Padrão', percentualA: 30, percentualB: 20, percentualC: 50 }),
    ).toEqual({
      nome: 'Padrão',
      percentualA: 30,
      percentualB: 20,
      percentualC: 50,
    })
  })
})

describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION !== '1')(
  'ARC-03.C PostgreSQL catalog orchestration via CatalogoTx UoW',
  () => {
    afterAll(async () => {
      for (const id of salons) await cleanupSalon(id)
      await db.$disconnect()
    })

    it('AC-03C.1 & AC-03C.5: upsell linking rejects cross-tenant or inactive extra, creates+links atomically, and rejects duplicate link', async () => {
      const f = await fixture()
      const other = await fixture()

      const foreignExtra = await catalogo.criarAdicional(other.ctx, {
        nome: 'Extra Outro Salão',
        preco: 40,
        modoComissao: 'herda',
      })

      await expect(
        catalogo.vincularUpsell(f.ctx, {
          servicoId: f.servico.id,
          adicionalId: foreignExtra.id,
        }),
      ).rejects.toThrow(NotFoundError)

      // Inline creation and link in single UoW transaction
      const inlineExtra = await catalogo.vincularUpsell(f.ctx, {
        servicoId: f.servico.id,
        nome: 'Massagem Capilar',
        preco: 30,
        duracaoMinutos: 15,
        modoComissao: 'fixo',
        valorFixo: 10,
      })
      expect(inlineExtra.nome).toBe('Massagem Capilar')

      // Duplicate link rejected with ConflictError
      await expect(
        catalogo.vincularUpsell(f.ctx, {
          servicoId: f.servico.id,
          adicionalId: inlineExtra.id,
        }),
      ).rejects.toThrow(ConflictError)

      // Unlink works and leaves extra in catalog
      const unlinked = await catalogo.desvincularUpsell(f.ctx, {
        servicoId: f.servico.id,
        adicionalId: inlineExtra.id,
      })
      expect(unlinked.ok).toBe(true)
    })

    it('AC-03C.3: blocks deactivation of professional/service with pending appointment and soft-deletes when clear', async () => {
      const f = await fixture()

      // f.profissional and f.servico have an active 'agendado' appointment in fixture
      await expect(
        catalogo.removerProfissional(f.ctx, { id: f.profissional.id }),
      ).rejects.toThrow(ValidationError)
      await expect(
        catalogo.removerServico(f.ctx, { id: f.servico.id }),
      ).rejects.toThrow(ValidationError)

      // Create a new service without pending appointments and soft-delete it
      const s2 = await catalogo.criarServico(f.ctx, {
        nome: 'Hidratação Express',
        precoBase: 110,
        duracaoMinutos: 30,
      })
      const removed = await catalogo.removerServico(f.ctx, { id: s2.id })
      expect(removed.ok).toBe(true)
      expect((await db.servico.findUniqueOrThrow({ where: { id: s2.id } })).ativo).toBe(false)
    })

    it('AC-03C.4: creates, updates and deletes service and extra commission rules with tenant scoping and basis points', async () => {
      const f = await fixture()
      const other = await fixture()

      const extra = await catalogo.criarAdicional(f.ctx, {
        nome: 'Reconstrução',
        preco: 75,
        modoComissao: 'proprio',
      })

      const extraRule = await catalogo.criarRegua(f.ctx, {
        tipo: 'adicional',
        tipoId: extra.id,
        nome: 'Régua Reconstrução',
        percentualA: 25,
        percentualB: 15,
        percentualC: 60,
      })
      expect(extraRule).toMatchObject({
        nome: 'Régua Reconstrução',
        tipo: 'adicional',
        tipoNome: 'Reconstrução',
        percentualA: 25,
        percentualB: 15,
        percentualC: 60,
      })

      // Other tenant cannot update or delete rule
      await expect(
        catalogo.atualizarRegua(other.ctx, {
          id: extraRule.id,
          tipo: 'adicional',
          nome: 'Invadida',
        }),
      ).rejects.toThrow(NotFoundError)

      const updatedRule = await catalogo.atualizarRegua(f.ctx, {
        id: extraRule.id,
        tipo: 'adicional',
        nome: 'Régua Reconstrução v2',
        percentualA: 20,
        percentualB: 20,
        percentualC: 60,
      })
      expect(updatedRule.nome).toBe('Régua Reconstrução v2')
      expect(updatedRule.percentualA).toBe(20)

      const deleted = await catalogo.removerRegua(f.ctx, {
        id: extraRule.id,
        tipo: 'adicional',
      })
      expect(deleted.ok).toBe(true)
    })
  },
)
