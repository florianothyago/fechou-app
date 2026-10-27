import { describe, expect, it, vi } from 'vitest'
import { ForbiddenError, NotFoundError, UnauthorizedError } from '@/shared/errors/domain-errors'
import { bookingActor, bookingGrant } from '@/shared/http/public-booking'
import type { IAgendaReadRepository, PublicBookingRecord } from '@/modules/agenda/application/ports/IAgendaReadRepository'
import { publicBookingSummary } from '@/modules/agenda/application/queries/publicBookingSummary'

function makeReadRepo(record: PublicBookingRecord | null): IAgendaReadRepository {
  return {
    salonBySlug: vi.fn(),
    salonById: vi.fn(),
    professional: vi.fn(),
    professionals: vi.fn(),
    services: vi.fn(),
    appointments: vi.fn(),
    dates: vi.fn(),
    publicBookingById: vi.fn(async (salonId: string, bookingId: string) => {
      if (!record || record.salonId !== salonId || record.id !== bookingId) return null
      return record
    }),
  }
}

const sampleRecord: PublicBookingRecord = {
  id: 'booking-1',
  salonId: 'salon-1',
  publicActorId: 'public:actor-1',
  status: 'agendado',
  dataHora: new Date('2026-10-28T14:30:00.000Z'),
  duracaoMinutos: null,
  profissional: { id: 'prof-1', salonId: 'salon-1', nome: 'Camila' },
  servico: { id: 'srv-1', salonId: 'salon-1', nome: 'Corte Feminino', duracaoMinutos: 60 },
  adicionais: [
    { adicional: { salonId: 'salon-1', duracaoMinutos: 15 } },
    { adicional: { salonId: 'salon-1', duracaoMinutos: 15 } },
  ],
}

describe('AG-A: BKG-SUMMARY public booking summary', () => {
  it('AC-AG-A1/A2: returns minimal summary with civil datetime and total duration when grant and publicActorId match', async () => {
    const grant = await bookingGrant('public:actor-1', 'salon-1', 'booking-1')
    const actor = await bookingActor(grant, 'booking-1')
    const repo = makeReadRepo(sampleRecord)

    const summary = await publicBookingSummary(actor, 'booking-1', repo)
    expect(summary).toEqual({
      id: 'booking-1',
      status: 'agendado',
      dataHoraCivil: '2026-10-28T14:30:00',
      duracaoMinutos: 90,
      profissional: { id: 'prof-1', nome: 'Camila' },
      servico: { id: 'srv-1', nome: 'Corte Feminino' },
    })
    expect('cliente' in (summary as unknown as Record<string, unknown>)).toBe(false)
    expect('telefone' in (summary as unknown as Record<string, unknown>)).toBe(false)
    expect('accessToken' in (summary as unknown as Record<string, unknown>)).toBe(false)
  })

  it('AC-AG-A1: rejects invalid, missing, or cross-booking grant before querying', async () => {
    await expect(bookingActor('', 'booking-1')).rejects.toBeInstanceOf(UnauthorizedError)
    const grantOtherBooking = await bookingGrant('public:actor-1', 'salon-1', 'booking-2')
    await expect(bookingActor(grantOtherBooking, 'booking-1')).rejects.toBeInstanceOf(ForbiddenError)
  })

  it('AC-AG-A1: denies when persisted publicActorId was revoked or belongs to another actor/tenant', async () => {
    const grant = await bookingGrant('public:actor-1', 'salon-1', 'booking-1')
    const actor = await bookingActor(grant, 'booking-1')

    // Revoked publicActorId
    const revokedRepo = makeReadRepo({ ...sampleRecord, publicActorId: null })
    await expect(publicBookingSummary(actor, 'booking-1', revokedRepo)).rejects.toBeInstanceOf(ForbiddenError)

    // Different publicActorId
    const differentActorRepo = makeReadRepo({ ...sampleRecord, publicActorId: 'public:actor-2' })
    await expect(publicBookingSummary(actor, 'booking-1', differentActorRepo)).rejects.toBeInstanceOf(ForbiddenError)

    // Missing in tenant
    const wrongTenantActor = { ...actor, salonId: 'salon-2' }
    const validRepo = makeReadRepo(sampleRecord)
    await expect(publicBookingSummary(wrongTenantActor, 'booking-1', validRepo)).rejects.toBeInstanceOf(NotFoundError)
  })

  it('AC-AG-A1: rejects non-public actor or cross-tenant relation on the booking record', async () => {
    const repo = makeReadRepo({
      ...sampleRecord,
      profissional: { ...sampleRecord.profissional, salonId: 'salon-foreign' },
    })
    const grant = await bookingGrant('public:actor-1', 'salon-1', 'booking-1')
    const actor = await bookingActor(grant, 'booking-1')

    await expect(publicBookingSummary(actor, 'booking-1', repo)).rejects.toBeInstanceOf(ForbiddenError)
    await expect(
      publicBookingSummary(
        { salonId: 'salon-1', actorId: 'user:1', role: 'gestor', bookingId: 'booking-1' },
        'booking-1',
        makeReadRepo(sampleRecord),
      ),
    ).rejects.toBeInstanceOf(ForbiddenError)
  })
})
