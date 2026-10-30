import { afterEach, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { proxy } from '@/proxy'
import { bookingGrant, customerGrant } from '@/shared/http/public-booking'

const { confirmarReserva } = vi.hoisted(() => ({ confirmarReserva: vi.fn() }))
vi.mock('@/modules/agenda', () => ({ confirmarReserva }))
afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks() })

it('permite POST público sem sessão e mantém outros métodos protegidos', async () => {
  const url = 'http://localhost/api/agenda/a/confirmar-link'
  expect((await proxy(new NextRequest(url, { method: 'POST' }))).status).toBe(200)
  expect((await proxy(new NextRequest(url))).status).toBe(401)
})

it('confirma com Bearer da reserva e preserva a chave de idempotência', async () => {
  vi.stubEnv('JWT_SECRET', 'test-only-secret-with-at-least-thirty-two-characters')
  const { POST } = await import('@/app/api/agenda/[id]/confirmar-link/route')
  confirmarReserva.mockResolvedValue({ ok: true, confirmadoEm: '2026-10-30T12:00:00.000Z' })
  const token = await bookingGrant('public:c', 's', 'a')
  const response = await POST(new Request('http://localhost', { method: 'POST', headers: {
    authorization: `Bearer ${token}`, 'idempotency-key': 'confirmar-1', 'x-salon-id': 'forjado',
  } }), { params: Promise.resolve({ id: 'a' }) })
  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ ok: true, confirmadoEm: '2026-10-30T12:00:00.000Z' })
  expect(response.headers.get('cache-control')).toBe('no-store')
  expect(confirmarReserva).toHaveBeenCalledWith({ salonId: 's', actorId: 'public:c', role: 'public', bookingId: 'a' }, 'a', 'confirmar-1')
})

it('recusa token ausente, adulterado, de outra reserva ou de perfil sem chamar a confirmação', async () => {
  vi.stubEnv('JWT_SECRET', 'test-only-secret-with-at-least-thirty-two-characters')
  const { POST } = await import('@/app/api/agenda/[id]/confirmar-link/route')
  for (const [token, status] of [
    ['', 401], ['adulterado', 401],
    [await bookingGrant('public:c', 's', 'outra'), 403],
    [await customerGrant('s', 'c'), 401],
  ] as const) {
    const response = await POST(new Request('http://localhost', { method: 'POST', headers: { authorization: `Bearer ${token}` } }), { params: Promise.resolve({ id: 'a' }) })
    expect(response.status).toBe(status)
  }
  expect(confirmarReserva).not.toHaveBeenCalled()
})
