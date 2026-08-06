import { randomUUID } from 'node:crypto'
import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'

const runIntegration = process.env.RUN_POSTGRES_INTEGRATION === '1'

describe.skipIf(!runIntegration)('persistencia PostgreSQL do MVP', () => {
  const slug = `integration-${randomUUID()}`
  let salonId = ''
  let serviceId = ''
  let professionalId = ''
  let clientId = ''

  beforeAll(async () => {
    const salon = await db.salon.create({
      data: { nome: 'Integration Salon', slug },
    })
    salonId = salon.id

    const service = await db.servico.create({
      data: { salonId, nome: 'Integration Service', precoBase: 12.34, duracaoMinutos: 60 },
    })
    serviceId = service.id

    const professional = await db.profissional.create({
      data: { salonId, nome: 'Integration Professional' },
    })
    professionalId = professional.id

    const client = await db.cliente.create({
      data: { salonId, nome: 'Integration Client', telefone: '00000000000' },
    })
    clientId = client.id
  })

  afterAll(async () => {
    if (!salonId) return
    await db.agendamento.deleteMany({ where: { salonId } })
    await db.servico.deleteMany({ where: { salonId } })
    await db.profissional.deleteMany({ where: { salonId } })
    await db.cliente.deleteMany({ where: { salonId } })
    await db.salon.delete({ where: { id: salonId } })
    await db.$disconnect()
  })

  it('persiste dinheiro em centavos e devolve a interface em reais', async () => {
    const service = await db.servico.findUnique({ where: { id: serviceId } })
    expect(service?.precoBase).toBeCloseTo(12.34)

    const raw = await db.$queryRaw<Array<{ preco_base: number }>>(Prisma.sql`
      SELECT "preco_base" FROM "servicos" WHERE "id" = ${serviceId}
    `)
    expect(raw[0]?.preco_base).toBe(1234)
  })

  it('persiste duração e observação do agendamento', async () => {
    const appointment = await db.agendamento.create({
      data: {
        salonId,
        profissionalId: professionalId,
        clienteId: clientId,
        servicoId: serviceId,
        dataHora: new Date(Date.UTC(2026, 7, 6, 10, 0)),
        status: 'bloqueado',
        duracaoMinutos: 90,
        observacoes: 'Integration block',
      },
    })

    expect(appointment.duracaoMinutos).toBe(90)
    expect(appointment.observacoes).toBe('Integration block')
  })

  it('rejeita preço negativo pela constraint do banco', async () => {
    await expect(db.servico.create({
      data: { salonId, nome: 'Invalid Service', precoBase: -1, duracaoMinutos: 30 },
    })).rejects.toThrow()
  })
})
