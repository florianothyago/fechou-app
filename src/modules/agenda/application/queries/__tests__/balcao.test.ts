import { describe, it, expect } from 'vitest'
import { montarHoje, montarSemana, type BalcaoDados } from '../balcao'

const dados: BalcaoDados = {
 salon: { id: 's', timeZone: 'America/Sao_Paulo', horaAbertura: 480, horaFechamento: 720 },
 profissionais: [{ id: 'p', nome: 'Ana' }], horarios: [], feriados: [], faltas: {},
 agendamentos: [
  { id: 'a', profissionalId: 'p', clienteId: 'c', servicoId: 's1', dataHora: new Date('2026-10-29T09:00:00Z'), status: 'agendado', chegadaEm: new Date('2026-10-29T11:55:00Z'), iniciadoEm: null, duracaoMinutos: 60, cliente: { id: 'c', nome: 'C' }, profissional: { id: 'p', nome: 'Ana' }, servico: { id: 's1', nome: 'Corte', duracaoMinutos: 60 }, adicionais: [] },
 ],
}
describe('balcao', () => {
 it('uses actual arrival time and returns only the contracted fields', () => {
  const result = montarHoje(dados, '2026-10-29', new Date('2026-10-29T12:00:00Z'))
  expect(result.naEspera[0].esperaMin).toBe(5)
  expect(result.naEspera[0].horario).toBe('2026-10-29T09:00:00')
  expect(result.lacunas[0]).toMatchObject({ inicio: '2026-10-29T10:00:00', fim: '2026-10-29T12:00:00', minutos: 120 })
  expect(JSON.stringify(result)).not.toMatch(/preco|valor/)
 })
 it('computes weekly occupancy in minutes without money', () => {
  const result = montarSemana(dados, '2026-10-29')
  expect(result.fim).toBe('2026-11-05')
  expect(result.dias[0]).toMatchObject({ data: '2026-10-29', atendimentos: 1, ocupacaoPct: 25 })
  expect(JSON.stringify(result)).not.toMatch(/preco|valor/)
 })
})

import { RegistrarBalcaoUseCase } from '../../use-cases/RegistrarBalcaoUseCase'
import type { AgendaTx } from '../../ports/AgendaTx'
it('registers arrival once even with a new operation id', async () => {
 const booking = { id:'a', salonId:'s', profissionalId:'p', clienteId:'c', status:'agendado', chegadaEm:null, iniciadoEm:null, servico:{salonId:'s'}, profissional:{salonId:'s'}, cliente:{salonId:'s'} }
 const tx = { activeIdentity:async()=>({ userId:'u', salonId:'s', papel:'gestor', profissionalId:null, professionalSalonId:null, professionalActive:null }), loadBooking:async()=>booking, changeBooking:async (_:string, change:object)=>Object.assign(booking,change) } as unknown as AgendaTx
 const events: string[] = []
 const factory = { forActor:()=>({ execute:async (_:unknown, __:unknown, callbacks:{authorize:(tx:AgendaTx)=>Promise<void>; mutate:(tx:AgendaTx)=>Promise<{result:unknown;events:{eventType:string}[]}>})=>{ await callbacks.authorize(tx); const outcome=await callbacks.mutate(tx); events.push(...outcome.events.map(e=>e.eventType)); return outcome.result } }) }
 const usecase = new RegistrarBalcaoUseCase(factory as never, { now:()=>new Date('2026-10-29T12:00:00Z') })
 const actor = { salonId:'s', actorId:'user:u', role:'gestor' as const }
 await usecase.execute(actor,'a','chegada','one')
 await usecase.execute(actor,'a','chegada','two')
 expect(events).toEqual(['atendimento.chegada'])
 expect(booking.chegadaEm).toEqual(new Date('2026-10-29T12:00:00Z'))
})
it('restricts professionals to their own appointments and start to agendado', async () => {
 const booking = { id:'a', salonId:'s', profissionalId:'other', clienteId:'c', status:'agendado', chegadaEm:null, iniciadoEm:null, servico:{salonId:'s'}, profissional:{salonId:'s'}, cliente:{salonId:'s'} }
 const tx = { activeIdentity:async()=>({userId:'u',salonId:'s',papel:'profissional',profissionalId:'p',professionalSalonId:'s',professionalActive:true}), loadBooking:async()=>booking, changeBooking:async (_:string, change:object)=>Object.assign(booking,change) } as unknown as AgendaTx
 const factory = {forActor:()=>({execute:async (_:unknown,__:unknown,c:{authorize:(tx:AgendaTx)=>Promise<void>;mutate:(tx:AgendaTx)=>Promise<unknown>})=>{await c.authorize(tx);return (await c.mutate(tx) as {result:unknown}).result}})}
 const usecase = new RegistrarBalcaoUseCase(factory as never)
 const actor = {salonId:'s',actorId:'user:u',role:'profissional' as const,profissionalId:'p'}
 await expect(usecase.execute(actor,'a','iniciar','one')).rejects.toMatchObject({statusCode:403})
 booking.profissionalId='p'; booking.status='finalizado'
 await expect(usecase.execute(actor,'a','iniciar','two')).rejects.toMatchObject({statusCode:409})
 booking.status='agendado'
 await expect(usecase.execute(actor,'a','iniciar','three')).resolves.toMatchObject({id:'a',status:'em_atendimento'})
})

import { isAllowed } from '@/lib/authz'
it('exposes counter routes only to the roles in the contract', () => {
 for (const role of ['gestor','recepcionista','profissional'] as const) {
  expect(isAllowed('/api/agenda/hoje','GET',role)).toBe(true)
  expect(isAllowed('/api/agenda/a/chegada','POST',role)).toBe(true)
  expect(isAllowed('/api/agenda/a/iniciar','POST',role)).toBe(true)
 }
 expect(isAllowed('/api/agenda/semana','GET','profissional')).toBe(false)
 expect(isAllowed('/api/agenda/semana','GET','recepcionista')).toBe(true)
})
it('amplia a rotina com ocupação, equipe e indicadores de cliente sem inventar confirmação', () => {
 const enhanced = { ...dados, faltas: { c: 2 }, primeiraVisita: { c: true }, cuidadosAtivos: { c: true }, agendamentos: [ { ...dados.agendamentos[0], chegadaEm: null, cliente: { id:'c', nome:'C', telefone:'11999999999' } } ] }
 const result = montarHoje(enhanced, '2026-10-29', new Date('2026-10-29T11:00:00Z'))
 expect(result.ocupacaoPct).toBe(25)
 expect(result.equipe).toEqual([{profissional:{id:'p',nome:'Ana'},status:'livre',proximoHorario:'2026-10-29T09:00:00',atendimentosHoje:1}])
 expect(result.proximas[0]).toMatchObject({cliente:{telefone:'11999999999',faltasRecentes:2,primeiraVisita:true,temCuidado:true},confirmacao:null})
})
it('dinheiro só é consultado e devolvido para gestora', async () => {
 const { adicionarDinheiroHoje } = await import('../balcao')
 let chamadas = 0
 const consulta = async () => { chamadas++; return {recebido:123.45,previsto:80} }
 const resposta = montarHoje(dados,'2026-10-29',new Date('2026-10-29T12:00:00Z'))
 expect(await adicionarDinheiroHoje(resposta,'gestor',consulta)).toMatchObject({dinheiro:{recebido:123.45,previsto:80}})
 for (const papel of ['profissional','recepcionista']) expect(await adicionarDinheiroHoje(resposta,papel,consulta)).not.toHaveProperty('dinheiro')
 expect(chamadas).toBe(1)
})
