import { describe, it, expect } from 'vitest'
import { formatDataAgendamento, parseLocalDateOnly, parseLocalDateTime, minutosDoDia, formatHoraAgendamento } from '@/lib/agenda-time'
import { getDayBoundsUTC, getMonthBoundsUTC, parseCivilDate } from '@/shared/civil-time/agenda-time'
import { calcularDiaDisponivel } from '@/modules/agenda/application/queries/disponibilidade-v3'
import { validarPrazoLink, validarSlotV3 } from '@/modules/agenda/application/queries/regras-publicas-v3'

describe('agenda timezone', () => {
  it('preserva o horário local escolhido ao montar o Date do agendamento', () => {
    const dt = parseLocalDateTime('2026-07-10T09:30:00')

    expect(dt.getUTCFullYear()).toBe(2026)
    expect(dt.getUTCMonth()).toBe(6)
    expect(dt.getUTCDate()).toBe(10)
    expect(dt.getUTCHours()).toBe(9)
    expect(dt.getUTCMinutes()).toBe(30)
    expect(minutosDoDia(dt)).toBe(570)
    expect(formatHoraAgendamento(dt)).toBe('09:30')
  })

  it('mantém a data em UTC para consultas de dia', () => {
    const inicio = parseLocalDateOnly('2026-07-10')
    const fim = new Date(inicio.getTime() + 24 * 60 * 60 * 1000)

    expect(inicio.getUTCDate()).toBe(10)
    expect(fim.getUTCDate()).toBe(11)
    expect(formatDataAgendamento(inicio)).toBe('2026-07-10')
  })
})

describe('COR-03: fronteiras civis e disponibilidade', () => {
  it('TMP-02: intervalos incluem início e excluem fim, inclusive fevereiro bissexto e ano novo', () => {
    for (const [date, end] of [['2024-02-29', '2024-03-01'], ['2026-12-31', '2027-01-01']]) {
      const bounds = getDayBoundsUTC(date)
      expect(bounds.start.toISOString()).toBe(`${date}T00:00:00.000Z`)
      expect(bounds.end.toISOString()).toBe(`${end}T00:00:00.000Z`)
      expect(new Date(bounds.end.getTime() - 1).getUTCDate()).toBe(Number(date.slice(-2)))
    }
    expect(getMonthBoundsUTC(2024, 2).end.toISOString()).toBe('2024-03-01T00:00:00.000Z')
    expect(getMonthBoundsUTC(2026, 12).end.toISOString()).toBe('2027-01-01T00:00:00.000Z')
    expect(() => parseCivilDate('2026-02-29')).toThrow()
  })

  it('TMP-03: feriado parcial intersecta escala e duração total; folga ou feriado fechado elimina vagas', () => {
    const base = {data:'2026-10-29',hoje:'2026-10-28',agora:'2026-10-28T08:00',janelaDias:60,antecedenciaMin:120,
      funcionamento:{abreMin:480,fechaMin:1080},feriado:{fechado:false,abreMin:540,fechaMin:780},duracaoMin:90,
      profissionais:[{id:'p',escala:[{diaSemana:4,abreMin:600,fechaMin:720}]}],agendamentos:[]}
    expect(calcularDiaDisponivel(base).horarios.map(h => h.inicio)).toEqual(['2026-10-29T10:00', '2026-10-29T10:30'])
    expect(calcularDiaDisponivel({...base, feriado:{fechado:true,abreMin:null,fechaMin:null}}).horarios).toEqual([])
    expect(calcularDiaDisponivel({...base, profissionais:[{id:'p',escala:[{diaSemana:4,abreMin:null,fechaMin:null}]}]}).horarios).toEqual([])
  })

  it('TMP-04: antecedência e prazo do link aceitam igualdade; janela inclui último dia', () => {
    const rules={timeZone:'America/Sao_Paulo',janelaReservaDias:1,antecedenciaReservaMin:120,limiteCancelamentoLinkMin:1440,funcionamento:{abreMin:0,fechaMin:1440},feriado:null,escala:[]}
    const slot='2026-10-30T10:00'
    for (const now of ['2026-10-30T10:59:59.999Z','2026-10-30T11:00:00.000Z'])
      expect(() => validarSlotV3(slot,30,rules,new Date(now),true)).not.toThrow()
    expect(() => validarSlotV3(slot,30,rules,new Date('2026-10-30T11:00:00.001Z'),true)).toThrow()
    expect(() => validarSlotV3('2026-10-31T10:00',30,rules,new Date('2026-10-30T11:00:00Z'),true)).not.toThrow()
    expect(() => validarSlotV3('2026-11-01T10:00',30,rules,new Date('2026-10-30T11:00:00Z'),true)).toThrow()
    for (const now of ['2026-10-29T12:59:59.999Z','2026-10-29T13:00:00.000Z'])
      expect(() => validarPrazoLink(slot,rules,new Date(now))).not.toThrow()
    expect(() => validarPrazoLink(slot,rules,new Date('2026-10-29T13:00:00.001Z'))).toThrowError(expect.objectContaining({code:'FORA_DO_PRAZO_LINK',statusCode:409}))
  })
})
