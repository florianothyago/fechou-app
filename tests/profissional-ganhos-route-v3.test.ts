import { describe, expect, it, vi } from 'vitest'
const { ganhos } = vi.hoisted(() => ({ ganhos: vi.fn() }))
vi.mock('@/modules/financeiro', () => ({ financeiro: { ganhos } }))
import { GET } from '@/app/api/profissional/ganhos/route'
import { isAllowed } from '@/lib/authz'
const headers = { 'x-salon-id': 's1', 'x-user-id': 'u1', 'x-user-role': 'profissional', 'x-profissional-id': 'p1' }
describe('rota de ganhos', () => {
 it('exige filtros e restringe acesso à profissional', async () => {
  expect((await GET(new Request('http://localhost/api/profissional/ganhos', { headers }))).status).toBe(400)
  expect(isAllowed('/api/profissional/ganhos', 'GET', 'profissional')).toBe(true)
  expect(isAllowed('/api/profissional/ganhos', 'GET', 'recepcionista')).toBe(false)
  expect(isAllowed('/api/profissional/ganhos', 'GET', 'gestor')).toBe(false)
 })
 it('repassa identidade e filtros e envia resposta privada', async () => {
  ganhos.mockResolvedValue({ total: 100 })
  const response = await GET(new Request('http://localhost/api/profissional/ganhos?periodo=dia&ref=2026-10-29', { headers }))
  expect(response.status).toBe(200)
  expect(response.headers.get('Cache-Control')).toBe('private, no-store')
  expect(ganhos).toHaveBeenCalledWith({ salonId: 's1', userId: 'u1', role: 'profissional', profissionalId: 'p1' }, 'dia', '2026-10-29')
 })
})
