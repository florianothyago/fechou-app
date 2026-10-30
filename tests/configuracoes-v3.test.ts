import { describe, expect, it } from 'vitest'
import { validarSecao } from '@/modules/identidade/application/configuracoes'

describe('configurações v3', () => {
 it('rejeita faixas inválidas e fuso inválido', () => {
  expect(() => validarSecao('agenda-online', {janelaReservaDias:0})).toThrow()
  expect(() => validarSecao('agenda-online', {antecedenciaReservaMin:-1})).toThrow()
  expect(() => validarSecao('dinheiro', {trocoInicialCentavos:-1})).toThrow()
  expect(() => validarSecao('salao', {timeZone:'Fuso/Imaginario'})).toThrow()
  expect(() => validarSecao('horarios', {horarios:[{diaSemana:1,abreMin:600,fechaMin:500}],feriados:[]})).toThrow()
 })
 it('aceita dados válidos por seção', () => {
  expect(validarSecao('agenda-online', {janelaReservaDias:60,antecedenciaReservaMin:120,limiteCancelamentoLinkMin:1440,listaEsperaAtiva:true})).toMatchObject({janelaReservaDias:60})
 })
})

import { vi } from 'vitest'
import { PrismaConfiguracoesRepository } from '@/modules/identidade/infrastructure/PrismaConfiguracoesRepository'
vi.mock('@/shared/serializable-retry/with-serializable-tx', () => ({ withSerializableTx: (client: { $transaction: (f: unknown) => unknown }, f: unknown) => client.$transaction(f) }))
const ctx = {userId:'u',salonId:'s',role:'gestor' as const,profissionalId:null}
it('lê horários legados e grava antes/depois dentro da transação', async () => {
 const salon={id:'s',nome:'Teste',slug:'teste',tema:'day',timeZone:'America/Sao_Paulo',horaAbertura:480,horaFechamento:1200,janelaReservaDias:60,antecedenciaReservaMin:120,limiteCancelamentoLinkMin:1440,listaEsperaAtiva:true,listaEsperaPrazoMin:30}
 const historico = vi.fn(async (_input: unknown) => ({}))
 let inTransaction = false
 const tx = {
  usuario:{findUnique:async()=>({papel:'gestor',profissionalId:null})},
  salon:{findUnique:async()=>({...salon}), update:async({data}:{data:Partial<typeof salon>})=>{expect(inTransaction).toBe(true);Object.assign(salon,data);return salon}},
  horarioFuncionamento:{findMany:async()=>[]}, feriado:{findMany:async()=>[]},
  configuracaoHistorico:{create:async (input:unknown)=>{expect(inTransaction).toBe(true);return historico(input)}},
 }
 const client={...tx,$transaction:async(fn:(t:typeof tx)=>Promise<unknown>)=>{inTransaction=true;try{return await fn(tx)}finally{inTransaction=false}}}
 const repo=new PrismaConfiguracoesRepository(client as never)
 const hours=await repo.get(ctx,'horarios') as {horarios:Array<{abreMin:number}>,legado:boolean}
 expect(hours.legado).toBe(true)
 expect(hours.horarios).toHaveLength(7)
 expect(hours.horarios[0].abreMin).toBe(480)
 await repo.update(ctx,'agenda-online',{janelaReservaDias:90})
 expect(historico).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({salonId:'s',usuarioId:'u',secao:'agenda-online',antes:expect.objectContaining({janelaReservaDias:60}),depois:expect.objectContaining({janelaReservaDias:90})})}))
})
it('aceita e limita endereço, como chegar e comodidades', () => {
 expect(validarSecao('salao',{endereco:'Rua A',comoChegar:'Perto da praça',comodidades:['Wi-Fi']})).toMatchObject({endereco:'Rua A',comodidades:['Wi-Fi']})
 expect(validarSecao('salao',{endereco:null,comoChegar:null,comodidades:null})).toMatchObject({comodidades:null})
 for (const dados of [{endereco:'a'.repeat(201)},{comoChegar:'a'.repeat(501)},{comodidades:Array(11).fill('x')},{comodidades:['x'.repeat(41)]},{comodidades:[1]}]) expect(()=>validarSecao('salao',dados)).toThrow()
})
it('lê e grava os dados públicos do salão com histórico', async () => {
 const salon={id:'s',nome:'Teste',slug:'teste',tema:'day',timeZone:'America/Sao_Paulo',horaAbertura:480,horaFechamento:1200,endereco:null as string|null,comoChegar:null as string|null,comodidades:null as string[]|null}
 const historico=vi.fn()
 const tx={usuario:{findUnique:async()=>({papel:'gestor',profissionalId:null})},salon:{findUnique:async()=>({...salon}),update:async({data}:{data:Partial<typeof salon>})=>Object.assign(salon,data)},configuracaoHistorico:{create:historico}}
 const repo=new PrismaConfiguracoesRepository({...tx,$transaction:async(fn:(t:typeof tx)=>Promise<unknown>)=>fn(tx)} as never)
 expect(await repo.get(ctx,'salao')).toMatchObject({endereco:null,comoChegar:null,comodidades:[]})
 expect(await repo.update(ctx,'salao',validarSecao('salao',{endereco:'Rua A',comoChegar:'Centro',comodidades:['Wi-Fi']}))).toMatchObject({endereco:'Rua A',comoChegar:'Centro',comodidades:['Wi-Fi']})
 expect(historico).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({antes:expect.objectContaining({comodidades:[]}),depois:expect.objectContaining({comodidades:['Wi-Fi']})})}))
})
