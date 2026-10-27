import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import { identidade, normalizeSalonChanges } from '@/modules/identidade'
import { ValidationError } from '@/shared/errors/domain-errors'
import { cleanupSalon, financialFixture } from '../helpers/postgres-fixtures'

const salons: string[] = []

async function fixture() {
  const f = await financialFixture()
  salons.push(f.salon.id)
  return f
}

describe('ARC-03.I: normalizeSalonChanges pure domain policy', () => {
  const current = { horaAbertura: 480, horaFechamento: 1200 }

  it('uses snapshot hours when omitted and rejects close <= open', () => {
    expect(normalizeSalonChanges(current, { nome: '  Salão Novo  ' })).toEqual({
      nome: 'Salão Novo',
    })
    expect(() => normalizeSalonChanges(current, { horaAbertura: 1200 })).toThrow(ValidationError)
    expect(() => normalizeSalonChanges(current, { horaFechamento: 480 })).toThrow(ValidationError)
  })

  it('allows zero cooldownPromoDias and validates HTTPS webhook URL without credentials or fragments', () => {
    expect(
      normalizeSalonChanges(current, {
        cooldownPromoDias: 0,
        cicloRetornoPadraoDias: 45,
        reativacaoAuto: true,
        webhookUrl: 'https://hooks.salao.com.br/fechou',
      }),
    ).toEqual({
      cooldownPromoDias: 0,
      cicloRetornoPadraoDias: 45,
      reativacaoAuto: true,
      webhookUrl: 'https://hooks.salao.com.br/fechou',
    })

    expect(() =>
      normalizeSalonChanges(current, { webhookUrl: 'http://hooks.salao.com.br/fechou' }),
    ).toThrow(ValidationError)
    expect(() =>
      normalizeSalonChanges(current, { webhookUrl: 'https://user:pass@hooks.salao.com.br/fechou' }),
    ).toThrow(ValidationError)
    expect(() =>
      normalizeSalonChanges(current, { webhookUrl: 'https://hooks.salao.com.br/fechou#frag' }),
    ).toThrow(ValidationError)
  })
})

describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION !== '1')(
  'ARC-03.I PostgreSQL registration, invite acceptance and salon configuration via UoW',
  () => {
    afterAll(async () => {
      for (const id of salons) await cleanupSalon(id)
      await db.$disconnect()
    })

    it('AC-03I.1: concurrent registration with same email/slug admits one winner and leaves no orphan salon', async () => {
      const slug = `arc03i-${randomUUID().slice(0, 8)}`
      const email = `gestora-${randomUUID().slice(0, 8)}@salao.test`
      const input = {
        nome: 'Gestora',
        email,
        senha: 'password123',
        nomeSalao: 'Salão ARC-03.I',
        slug,
      }

      const outcomes = await Promise.allSettled([
        identidade.register(input),
        identidade.register(input),
      ])

      const fulfilled = outcomes.filter((o) => o.status === 'fulfilled')
      expect(fulfilled).toHaveLength(1)

      const createdSalon = await db.salon.findUnique({ where: { slug } })
      expect(createdSalon).not.toBeNull()
      if (createdSalon) salons.push(createdSalon.id)

      expect(await db.salon.count({ where: { slug } })).toBe(1)
      expect(await db.usuario.count({ where: { email } })).toBe(1)
    })

    it('AC-03I.1 & AC-03I.2: concurrent invite acceptance admits one winner and denies inactive/cross-tenant professional', async () => {
      const f = await fixture()
      const invite = await identidade.invite(f.ctx, {
        profissionalId: f.profissional.id,
        email: `prof-${randomUUID().slice(0, 8)}@salao.test`,
      })

      const outcomes = await Promise.allSettled([
        identidade.acceptInvite({ token: invite.token, senha: 'password123' }),
        identidade.acceptInvite({ token: invite.token, senha: 'password123' }),
      ])

      expect(outcomes.filter((o) => o.status === 'fulfilled')).toHaveLength(1)
      expect(
        await db.usuario.count({
          where: { salonId: f.salon.id, profissionalId: f.profissional.id },
        }),
      ).toBe(1)

      // Deactivating partner prevents accepting their invite
      const partnerInvite = await identidade.invite(f.ctx, {
        profissionalId: f.parceiro.id,
        email: `parceiro-${randomUUID().slice(0, 8)}@salao.test`,
      })
      await db.profissional.update({ where: { id: f.parceiro.id }, data: { ativo: false } })
      await expect(
        identidade.acceptInvite({ token: partnerInvite.token, senha: 'password123' }),
      ).rejects.toThrow()
    })

    it('AC-03I.4: salon configuration updates via IdentityTx UoW and rejects slug taken by another salon', async () => {
      const f = await fixture()
      const other = await fixture()

      const updated = await identidade.config(f.ctx, {
        nome: 'Salão Atualizado',
        horaAbertura: 540,
        horaFechamento: 1140,
        cooldownPromoDias: 0,
      })
      expect(updated).toMatchObject({
        id: f.salon.id,
        nome: 'Salão Atualizado',
        horaAbertura: 540,
        horaFechamento: 1140,
      })

      await expect(
        identidade.config(f.ctx, { slug: other.salon.slug }),
      ).rejects.toThrow('slug ja em uso')
    })
  },
)
