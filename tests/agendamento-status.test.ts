import { describe, expect, it } from 'vitest'
import { normalizarAgendamentoStatus } from '@/lib/agendamento-status'

describe('normalizarAgendamentoStatus', () => {
  it.each(['no_show', 'nao-compareceu', 'nao_compareceu'])('normaliza %s para o status canonico', status => {
    expect(normalizarAgendamentoStatus(status)).toBe('nao_compareceu')
  })

  it('preserva status sem alias', () => {
    expect(normalizarAgendamentoStatus('finalizado')).toBe('finalizado')
  })
})
