// UI-FUND-03 AC-03.2: casos de borda do model da Visão geral.
import { describe, expect, it } from 'vitest'
import {
  moneyInteiro,
  compacto, escalaEixo, formatarVariacao, gradeOcupacao, money, nivelRampa, pctDe,
  resumoPrevisao, rotuloPeriodo, serieDiaria, serieMensal, ticketDe, tipoDoPeriodo,
} from '../model/visao-geral'

const p = (data: string, realizado: number | null, previsto: number | null = null) => ({ data, realizado, previsto })

describe('Visão geral — model', () => {
  it('moneyInteiro arredonda para reais inteiros, inclusive negativo', () => {
    expect(moneyInteiro(-2527.76)).toBe(moneyInteiro(-2528))
    expect(moneyInteiro(-2527.76)).not.toMatch(/,\d{2}$/)
    expect(moneyInteiro(11140.4)).toMatch(/11\.140$/)
  })

  it('C2: meta com valor mostra % real e barra limitada a 100', () => {
    const r = resumoPrevisao([p('2026-10-01', 600), p('2026-10-31', null, 1200)], 1000)
    expect(r.pctMeta).toBe(120)
    expect(r.barraPrevisto).toBe(100)
    expect(r.barraRealizado).toBe(60)
  })

  it('C3: período em andamento prevê o fechamento', () => {
    const r = resumoPrevisao([p('2026-10-01', 500), p('2026-10-02', null, 900)], null)
    expect(r).toMatchObject({ tipo: 'deve-fechar', valor: 900, pctMeta: null })
    const s = serieDiaria([p('2026-10-01', 500), p('2026-10-02', null, 900)])
    expect(s.previsto.map(x => x.dia)).toEqual([1, 2])
  })

  it('C4: período encerrado vira "fechou"', () => {
    expect(resumoPrevisao([p('2026-09-01', 100), p('2026-09-30', 3000)], null)).toMatchObject({ tipo: 'fechou', valor: 3000 })
  })

  it('C5: sem média, previsão oculta', () => {
    expect(resumoPrevisao([p('2026-11-01', 0), p('2026-11-02', null)], null).tipo).toBeNull()
  })

  it('C7, C8: variação nula, zero, alta e queda', () => {
    expect(formatarVariacao(null)).toEqual({ texto: 'sem comparação', tom: 'neutro', direcao: null })
    expect(formatarVariacao(0).tom).toBe('neutro')
    expect(formatarVariacao(4.5)).toEqual({ texto: '+4,5%', tom: 'positivo', direcao: 'alta' })
    expect(formatarVariacao(-2)).toEqual({ texto: '−2%', tom: 'negativo', direcao: 'queda' })
  })

  it('C10: eixo inclui zero e valores negativos', () => {
    const e = escalaEixo(-300, 4100)
    expect(e.min).toBeLessThanOrEqual(-300)
    expect(e.max).toBeGreaterThanOrEqual(4100)
    expect(e.marcas).toContain(0)
    expect(serieMensal([p('2026-01-31', 1000), p('2026-02-28', 800)])[1].valor).toBe(-200)
  })

  it('C11: ano civil no meio do ano mistura realizado, previsto e vazio', () => {
    const s = serieMensal([p('2026-01-31', 1000), p('2026-02-15', 1500), p('2026-02-28', null, 2100), p('2026-03-31', null, 2600), p('2026-04-30', null)])
    expect(s).toEqual([
      { mes: 'jan', valor: 1000, previsto: false },
      { mes: 'fev', valor: 1100, previsto: false },
      { mes: 'mar', valor: 500, previsto: true },
      { mes: 'abr', valor: null, previsto: false },
    ])
  })

  it('C12, C24: janeiro compara com dezembro; datas lidas em UTC', () => {
    expect(rotuloPeriodo({ de: '2026-01-01', ate: '2026-01-31', basis: 'appointment-civil', timeZone: null }, 'mes'))
      .toEqual({ titulo: 'Janeiro', intervalo: '1 a 31 jan', comparacao: 'comparando com dezembro' })
    expect(rotuloPeriodo({ de: '2026-01-01', ate: '2026-12-31', basis: 'appointment-civil', timeZone: null }, 'ano').comparacao)
      .toBe('comparando com 2025')
  })

  it('C23: tipo do período vem da resposta', () => {
    expect(tipoDoPeriodo({ de: '2026-01-01', ate: '2026-12-31', basis: 'appointment-civil', timeZone: null })).toBe('ano')
    expect(tipoDoPeriodo({ de: '2026-01-01', ate: '2026-01-31', basis: 'appointment-civil', timeZone: null })).toBe('mes')
  })

  it('C13, C14: sem divisão por zero', () => {
    expect(ticketDe(500, 0)).toBeNull()
    expect(ticketDe(500, 4)).toBe(125)
    expect(pctDe(200, 0)).toBeNull()
    expect(pctDe(250, 1000)).toBe(25)
  })

  it('C17, C18: grade só com horas presentes, seg→dom, pct limitado', () => {
    const g = gradeOcupacao([
      { diaSemana: 0, hora: 9, pct: 10 }, { diaSemana: 2, hora: 14, pct: 130 }, { diaSemana: 2, hora: 9, pct: -5 },
    ])
    expect(g.dias.map(d => d.nome)).toEqual(['ter', 'dom'])
    expect(g.horas).toEqual([9, 14])
    expect(g.valor(2, 14)).toBe(100)
    expect(g.valor(2, 9)).toBe(0)
    expect(g.valor(0, 14)).toBeNull()
    expect(nivelRampa(0)).toBe(1)
    expect(nivelRampa(100)).toBe(7)
  })

  it('mapa de ocupação usa escala relativa ao maior valor do período', () => {
    const g = gradeOcupacao([{ diaSemana: 1, hora: 9, pct: 5 }, { diaSemana: 1, hora: 10, pct: 0 }])
    expect(g.maximo).toBe(5)
    expect(nivelRampa(5, g.maximo)).toBe(7)
    expect(nivelRampa(0, g.maximo)).toBe(1)
    expect(nivelRampa(0, 0)).toBe(1)
  })

  it('C21: valores grandes no eixo e no texto', () => {
    expect(compacto(1_234_567)).toBe('1,2 mi')
    expect(compacto(12_400)).toBe('12 mil')
    expect(compacto(1500)).toBe('1,5 mil')
    expect(money(1_234_567)).toBe('R$ 1.234.567')
    expect(money(89.9)).toBe('R$ 89,90')
    expect(money(-300)).toBe('−R$ 300')
  })
})
