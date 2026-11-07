import { beforeEach, describe, expect, it, vi } from 'vitest'
const findUnique = vi.fn()
vi.mock('@/lib/db', () => ({ db: { usuario: { findUnique: (...a: unknown[]) => findUnique(...a) } } }))
import { sessaoRevogada } from '@/shared/http/session-revocation'
const session = { userId:'u', salonId:'s', email:'u@example.com', role:'profissional' as const, profissionalId:'p', sessionVersion:'0' }
const active = { salonId:'s', papel:'profissional', profissionalId:'p', sessoesValidasDesde:null, profissional:{ativo:true,salonId:'s'} }
describe('sessaoRevogada', () => {
 beforeEach(() => findUnique.mockReset())
 it('consulta novamente e revoga o marcador anterior mesmo no mesmo segundo', async () => {
  findUnique.mockResolvedValueOnce(active).mockResolvedValueOnce({...active,sessoesValidasDesde:new Date(10500)})
  expect(await sessaoRevogada(session)).toBe(false)
  expect(await sessaoRevogada(session)).toBe(true)
  findUnique.mockResolvedValue({...active,sessoesValidasDesde:new Date(10500)})
  expect(await sessaoRevogada({...session,sessionVersion:'10500'})).toBe(false)
 })
 it('nega legado e identidade removida, alterada ou inativa', async () => {
  expect(await sessaoRevogada({...session,sessionVersion:undefined})).toBe(true)
  for (const user of [null,{...active,papel:'recepcionista'},{...active,profissional:{ativo:false,salonId:'s'}},{...active,salonId:'outro'}]) {
   findUnique.mockResolvedValueOnce(user)
   expect(await sessaoRevogada(session)).toBe(true)
  }
 })
 it('propaga falha de leitura', async () => {
  findUnique.mockRejectedValueOnce(new Error('banco fora'))
  await expect(sessaoRevogada(session)).rejects.toThrow('banco fora')
 })
})
