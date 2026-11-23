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

it('seriesSemanaisPeriodo divide o intervalo em 4 blocos com soma em reais', async () => {
  const { seriesSemanaisPeriodo } = await import('@/modules/financeiro/application/queries/visao-geral')
  const out = seriesSemanaisPeriodo('2026-10-01', '2026-10-28', {
    '2026-10-02': 10000,
    '2026-10-10': 20000,
    '2026-10-18': 30000,
    '2026-10-25': 40000,
  })
  expect(out).toEqual([100, 200, 300, 400])
})

it('agruparOrigensClientes normaliza nulas, calcula % sem NaN e trata lista vazia', async () => {
  const { agruparOrigensClientes } = await import('@/modules/financeiro/application/queries/visao-geral')
  expect(agruparOrigensClientes([])).toEqual([])
  expect(agruparOrigensClientes(['instagram', null, '', 'instagram', 'indicacao'])).toEqual([
    { origem: 'instagram', quantidade: 2, pct: 40 },
    { origem: 'nao_informada', quantidade: 2, pct: 40 },
    { origem: 'indicacao', quantidade: 1, pct: 20 },
  ])
})

it('calcularJanelaOciosa encontra o horário mais ocioso sem inventar ticket quando zerado', async () => {
  const { calcularJanelaOciosa } = await import('@/modules/financeiro/application/queries/visao-geral')
  expect(calcularJanelaOciosa([], 200)).toBeNull()
  expect(calcularJanelaOciosa([{ diaSemana: 2, hora: 14, pct: 0 }], 0)).toMatchObject({
    ocupacaoPct: 0,
    potencialReais: 0,
  })
  const j = calcularJanelaOciosa(
    [
      { diaSemana: 2, hora: 14, pct: 25 },
      { diaSemana: 2, hora: 15, pct: 35 },
      { diaSemana: 5, hora: 10, pct: 90 },
    ],
    200,
  )
  expect(j).toMatchObject({ diaSemana: 2, horaInicio: 14, horaFim: 16, ocupacaoPct: 30 })
  expect(j?.potencialReais).toBeGreaterThan(0)
})
