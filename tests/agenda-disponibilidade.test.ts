/**
 * TDD — Testes do motor de disponibilidade calcDisponibilidade
 *
 * Testa as funcoes reais exportadas: gerarSlots, horaParaMinutos,
 * minutosParaHora, temSobreposicao, calcularFimMinutos, verificarConflito,
 * slotsDisponiveis.
 */

import { describe, it, expect } from 'vitest'
import {
  gerarSlots,
  horaParaMinutos,
  minutosParaHora,
  temSobreposicao,
  calcularFimMinutos,
  verificarConflito,
  slotsDisponiveis,
} from '@/lib/calcDisponibilidade'
import type { AgendamentoConflito } from '@/lib/calcDisponibilidade'

// ─── Helpers ───────────────────────────────────────────────

function makeConflito(hora: string, duracao: number, profId = 'prof-1', dia = '2025-01-15'): AgendamentoConflito {
  const [year, month, day] = dia.split('-').map(Number)
  const [h, m] = hora.split(':').map(Number)
  return {
    id: 'ag-1',
    profissionalId: profId,
    dataHora: new Date(Date.UTC(year, month - 1, day, h, m, 0, 0)),
    duracaoMinutos: duracao,
  }
}

// ============================================================
// horaParaMinutos
// ============================================================
describe('horaParaMinutos', () => {
  it('"08:00" = 480 minutos', () => {
    expect(horaParaMinutos('08:00')).toBe(480)
  })
  it('"20:00" = 1200 minutos', () => {
    expect(horaParaMinutos('20:00')).toBe(1200)
  })
  it('"00:00" = 0', () => {
    expect(horaParaMinutos('00:00')).toBe(0)
  })
  it('"12:30" = 750', () => {
    expect(horaParaMinutos('12:30')).toBe(750)
  })
  it('"23:59" = 1439', () => {
    expect(horaParaMinutos('23:59')).toBe(1439)
  })
})

// ============================================================
// minutosParaHora
// ============================================================
describe('minutosParaHora', () => {
  it('480 → "08:00"', () => {
    expect(minutosParaHora(480)).toBe('08:00')
  })
  it('0 → "00:00"', () => {
    expect(minutosParaHora(0)).toBe('00:00')
  })
  it('750 → "12:30"', () => {
    expect(minutosParaHora(750)).toBe('12:30')
  })
  it('1439 → "23:59"', () => {
    expect(minutosParaHora(1439)).toBe('23:59')
  })
  it('round-trip: hora → min → hora', () => {
    const original = '14:35'
    expect(minutosParaHora(horaParaMinutos(original))).toBe(original)
  })
})

// ============================================================
// gerarSlots
// ============================================================
describe('gerarSlots', () => {
  it('08:00 as 20:00 → 24 slots de 30min', () => {
    const slots = gerarSlots('08:00', '20:00')
    expect(slots).toHaveLength(24)
    expect(slots[0].hora).toBe('08:00')
    expect(slots[0].minutos).toBe(480)
    expect(slots[23].hora).toBe('19:30')
    expect(slots[23].minutos).toBe(1170)
  })

  it('09:00 as 18:00 → 18 slots', () => {
    const slots = gerarSlots('09:00', '18:00')
    expect(slots).toHaveLength(18)
    expect(slots[0].hora).toBe('09:00')
    expect(slots[17].hora).toBe('17:30')
  })

  it('horario unico (mesma abertura e fechamento) → 0 slots', () => {
    const slots = gerarSlots('10:00', '10:00')
    expect(slots).toHaveLength(0)
  })

  it('slots em ordem cronologica', () => {
    const slots = gerarSlots('08:00', '12:00')
    for (let i = 1; i < slots.length; i++) {
      expect(slots[i].minutos).toBeGreaterThan(slots[i - 1].minutos)
    }
  })
})

// ============================================================
// calcularFimMinutos
// ============================================================
describe('calcularFimMinutos', () => {
  it('480 + 60 = 540 (08:00 + 1h = 09:00)', () => {
    expect(calcularFimMinutos(480, 60)).toBe(540)
  })
  it('570 + 90 = 660 (09:30 + 1h30 = 11:00)', () => {
    expect(calcularFimMinutos(570, 90)).toBe(660)
  })
  it('0 + 30 = 30', () => {
    expect(calcularFimMinutos(0, 30)).toBe(30)
  })
})

// ============================================================
// temSobreposicao
// ============================================================
describe('temSobreposicao', () => {
  // Borda exata: [08:00,09:00) e [09:00,10:00) → NAO conflita
  it('borda exata: 08-09 vs 09-10 → sem conflito', () => {
    expect(temSobreposicao(480, 540, 540, 600)).toBe(false)
  })

  it('sobreposicao parcial: 08:30-09:30 vs 09:00-10:00 → conflito', () => {
    expect(temSobreposicao(510, 570, 540, 600)).toBe(true)
  })

  it('totalmente antes: 07:00-08:00 vs 09:00-10:00 → sem conflito', () => {
    expect(temSobreposicao(420, 480, 540, 600)).toBe(false)
  })

  it('totalmente dentro: 09:00-09:30 vs 08:00-11:00 → conflito', () => {
    expect(temSobreposicao(540, 570, 480, 660)).toBe(true)
  })

  it('totalmente contem: 08:00-12:00 vs 09:00-10:00 → conflito', () => {
    expect(temSobreposicao(480, 720, 540, 600)).toBe(true)
  })
})

// ============================================================
// verificarConflito
// ============================================================
describe('verificarConflito', () => {
  const agendamentos: AgendamentoConflito[] = [
    makeConflito('09:00', 60, 'prof-1'),
    makeConflito('14:00', 90, 'prof-1'),
    makeConflito('10:00', 60, 'prof-2'), // outro profissional
  ]

  it('conflita com agendamento do mesmo profissional', () => {
    // 08:30-09:30 vs 09:00-10:00
    expect(verificarConflito(agendamentos, 'prof-1', 510, 60)).toBe(true)
  })

  it('nao conflita com agendamento de outro profissional', () => {
    // 10:00-11:00 vs prof-2 tem 10:00-11:00 → ignora porque prof diferente
    expect(verificarConflito(agendamentos, 'prof-1', 600, 60)).toBe(false)
  })

  it('nao conflita se horario livre', () => {
    // 11:00-12:00 → livre para prof-1
    expect(verificarConflito(agendamentos, 'prof-1', 660, 60)).toBe(false)
  })

  it('ignora agendamento por ID (para edicao)', () => {
    // 09:00-10:00 exatamente sobre o agend-1, mas ignorando agend-1 → sem conflito
    expect(verificarConflito(agendamentos, 'prof-1', 540, 60, 'ag-1')).toBe(false)
  })

  it('lista vazia → sem conflito', () => {
    expect(verificarConflito([], 'prof-1', 540, 60)).toBe(false)
  })
})

// ============================================================
// slotsDisponiveis
// ============================================================
describe('slotsDisponiveis', () => {
  const slots = gerarSlots('08:00', '20:00')

  it('sem agendamentos, servico 60min → todos os slots que cabem', () => {
    const disponiveis = slotsDisponiveis(slots, [], 'prof-1', 60)
    // Ultimo slot onde 60min cabe: 19:00 (19:00+60=20:00)
    // Primeiro: 08:00
    expect(disponiveis.length).toBe(23)
    expect(disponiveis[0].hora).toBe('08:00')
    expect(disponiveis[disponiveis.length - 1].hora).toBe('19:00')
  })

  it('servico 30min → todos os 24 slots cabem', () => {
    const disponiveis = slotsDisponiveis(slots, [], 'prof-1', 30)
    expect(disponiveis).toHaveLength(24)
  })

  it('servico 120min → slots de 08:00 as 18:00', () => {
    const disponiveis = slotsDisponiveis(slots, [], 'prof-1', 120)
    expect(disponiveis.length).toBe(21)
    expect(disponiveis[0].hora).toBe('08:00')
    expect(disponiveis[disponiveis.length - 1].hora).toBe('18:00')
  })

  it('com agendamento 09:00-10:00, servico 60min → bloqueia 08:30 e 09:00', () => {
    const agendamentos = [makeConflito('09:00', 60)]
    const disponiveis = slotsDisponiveis(slots, agendamentos, 'prof-1', 60)
    expect(disponiveis).not.toContainEqual(expect.objectContaining({ hora: '08:30' }))
    expect(disponiveis).not.toContainEqual(expect.objectContaining({ hora: '09:00' }))
    expect(disponiveis).toContainEqual(expect.objectContaining({ hora: '08:00' }))
    expect(disponiveis).toContainEqual(expect.objectContaining({ hora: '10:00' }))
  })

  it('dia totalmente lotado → 0 slots', () => {
    const agendamentos = [
      makeConflito('08:00', 360), // 08:00-14:00
      makeConflito('14:00', 360), // 14:00-20:00
    ]
    const disponiveis = slotsDisponiveis(slots, agendamentos, 'prof-1', 60)
    expect(disponiveis).toHaveLength(0)
  })

  it('servico de 150min → 18:30 nao aparece (passa do fechamento)', () => {
    const disponiveis = slotsDisponiveis(slots, [], 'prof-1', 150)
    // 18:00 + 150min = 20:30 > 20:00 → bloqueia 18:00 tambem
    expect(disponiveis[disponiveis.length - 1].hora).toBe('17:30')
  })

  it('nao conflita com agendamentos de outro profissional', () => {
    const agendamentos = [makeConflito('10:00', 60, 'prof-2')]
    const disponiveis = slotsDisponiveis(slots, agendamentos, 'prof-1', 60)
    // prof-1 pode usar 10:00 pois agendamento e de prof-2
    expect(disponiveis).toContainEqual(expect.objectContaining({ hora: '10:00' }))
  })
})
