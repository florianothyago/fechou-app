import { describe, expect, it, vi } from 'vitest'
import { AgendaUseCases } from '../../use-cases/AgendaUseCases'
import { isAllowed } from '@/lib/authz'

describe('profissional v3', () => {
 it('rejects appointments for another professional before reaching persistence', () => {
  const app = new AgendaUseCases({} as never)
  expect(() => app.create({salonId:'s',actorId:'user:u',role:'profissional',profissionalId:'p'}, {profissionalId:'other',servicoId:'svc',dataHora:'2026-10-29T10:00',clienteId:'c'}, 'op')).toThrowError(expect.objectContaining({statusCode:403}))
 })
 it('enables only the contracted roles on new routes', () => {
  expect(isAllowed('/api/agenda','POST','profissional')).toBe(true)
  expect(isAllowed('/api/agenda/no-show','PUT','profissional')).toBe(true)
  expect(isAllowed('/api/agenda/no-show','DELETE','profissional')).toBe(false)
  expect(isAllowed('/api/agenda/no-show','DELETE','gestor')).toBe(true)
  expect(isAllowed('/api/profissional/clientes','GET','profissional')).toBe(true)
  expect(isAllowed('/api/profissional/clientes','GET','recepcionista')).toBe(false)
 })
})

import { AlterarReservaUseCase } from '../../use-cases/AgendaUseCases'
import { DesfazerNoShowUseCase } from '../../use-cases/DesfazerNoShowUseCase'
import type { AgendaTx } from '../../ports/AgendaTx'
it('marks own absence, records previous status and manager restores it', async () => {
 const booking = {id:'a',salonId:'s',profissionalId:'p',clienteId:'c',status:'confirmado',servico:{salonId:'s'},profissional:{salonId:'s'},cliente:{salonId:'s'}}
 let previous:string|null = null
 const emitted: string[] = []
 const tx = {activeIdentity:async (id:string)=>({userId:id,salonId:'s',papel:id==='pro'?'profissional':'gestor',profissionalId:id==='pro'?'p':null,professionalSalonId:id==='pro'?'s':null,professionalActive:id==='pro'?true:null}),loadBooking:async()=>booking,changeBooking:async (_:string,change:object)=>Object.assign(booking,change),lastNoShowStatus:async()=>previous} as unknown as AgendaTx
 const factory = {forActor:()=>({execute:async (_:unknown,__:unknown,cb:{authorize:(tx:AgendaTx)=>Promise<void>;mutate:(tx:AgendaTx)=>Promise<{result:unknown;events:{eventType:string;payload:{statusAnterior?:string;acao?:string}}[]}>})=>{await cb.authorize(tx);const outcome=await cb.mutate(tx);for(const e of outcome.events){emitted.push(e.eventType);if(e.payload.acao==='marcado') previous=e.payload.statusAnterior??null}return outcome.result}})}
 const pro={salonId:'s',actorId:'user:pro',role:'profissional' as const,profissionalId:'p'}
 const manager={salonId:'s',actorId:'user:manager',role:'gestor' as const}
 await new AlterarReservaUseCase(factory as never).execute(pro,'no-show',{agendamentoId:'a'},'1')
 expect(booking.status).toBe('nao_compareceu')
 await new DesfazerNoShowUseCase(factory as never).execute(manager,'a','2')
 expect(booking.status).toBe('confirmado')
 expect(emitted).toEqual(['agendamento.nao-compareceu','agendamento.nao-compareceu'])
})

it('accepts a new customer for the professional own agenda', async () => {
 const create = vi.fn().mockResolvedValue({id:'new'})
 const app = new AgendaUseCases({create} as never)
 const actor = {salonId:'s',actorId:'user:u',role:'profissional' as const,profissionalId:'p'}
 await app.create(actor,{profissionalId:'p',servicoId:'svc',dataHora:'2026-10-29T10:00',clienteNovo:{nome:'Ana',telefone:'11999999999'}},'op')
 expect(create).toHaveBeenCalledWith(actor,expect.objectContaining({clienteNome:'Ana',clienteTelefone:'11999999999'}),'op')
})
