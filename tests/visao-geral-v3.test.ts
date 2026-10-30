import {expect,it} from 'vitest'
import { apropriarPorDias } from '@/modules/financeiro/application/queries/visao-geral'
it('semana que atravessa meses apropria cada valor mensal conforme seus dias',()=>{
 expect(apropriarPorDias('2026-10-29','2026-11-04',{'2026-10':31000,'2026-11':30000})).toBe(7000)
 expect(apropriarPorDias('2026-02-01','2026-02-28',{'2026-02':10001})).toBe(10001)
 expect(apropriarPorDias('2026-02-01','2026-02-07',{'2026-02':10001})).toBe(2500)
})
it('ocupação considera somente escala, sobreposição e intervalos ocupados',async()=>{
 const {metricasOcupacao}=await import('@/modules/agenda/application/queries/balcao')
 const dados={salon:{id:'s',timeZone:null,horaAbertura:480,horaFechamento:600},profissionais:[{id:'p',nome:'Ana'}],horarios:[],feriados:[],faltas:{},agendamentos:[{id:'a',profissionalId:'p',clienteId:'c',servicoId:'x',dataHora:new Date('2026-10-30T08:30Z'),status:'finalizado',chegadaEm:null,iniciadoEm:null,duracaoMinutos:60,cliente:{id:'c',nome:'C'},profissional:{id:'p',nome:'Ana'},servico:{id:'x',nome:'S',duracaoMinutos:60},adicionais:[]}]}
 const r=metricasOcupacao(dados,'2026-10-30','2026-10-30')
 expect(r).toMatchObject({minutos:120,ocupados:60,profissionais:[{id:'p',minutos:120,ocupados:60}]})
 expect(r.porHora).toEqual([{diaSemana:5,hora:8,minutos:60,ocupados:30},{diaSemana:5,hora:9,minutos:60,ocupados:30}])
})
it('janelas usam semana de segunda a domingo e meses anteriores completos',async()=>{
 const {janelaVisao}=await import('@/modules/financeiro/application/queries/visao-geral')
 expect(janelaVisao('semana','2026-10-30')).toEqual({de:'2026-10-26',ate:'2026-11-01',anteriorDe:'2026-10-19',anteriorAte:'2026-10-25'})
 expect(janelaVisao('mes','2026-03-10')).toEqual({de:'2026-03-01',ate:'2026-03-31',anteriorDe:'2026-02-01',anteriorAte:'2026-02-28'})
})
it('projeção usa média dos dias úteis transcorridos e não inventa previsão sem base',async()=>{
 const {acumuladoPrevisto}=await import('@/modules/financeiro/application/queries/visao-geral')
 const dias=['2026-10-26','2026-10-27','2026-10-28','2026-10-29'],uteis=['2026-10-26','2026-10-27','2026-10-28','2026-10-29']
 expect(acumuladoPrevisto(dias,uteis,'2026-10-27',{'2026-10-26':10000,'2026-10-27':30000})).toEqual([{data:'2026-10-26',realizado:100,previsto:null},{data:'2026-10-27',realizado:400,previsto:null},{data:'2026-10-28',realizado:null,previsto:600},{data:'2026-10-29',realizado:null,previsto:800}])
})
