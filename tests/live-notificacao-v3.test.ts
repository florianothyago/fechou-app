import { describe, expect, it } from 'vitest'
import { eventoVisivelParaUsuario } from '@/shared/live'

const ctx = { salonId: 's', userId: 'u1', role: 'profissional' as const, profissionalId: 'p1' }
describe('canal de notificações', () => {
  it('mostra notificação somente ao usuário destinatário', () => {
    expect(eventoVisivelParaUsuario('notificacao.nova', 'NotificacaoEquipe', { destinatarioUsuarioId: 'u1' }, ctx)).toBe(true)
    expect(eventoVisivelParaUsuario('notificacao.nova', 'NotificacaoEquipe', { destinatarioUsuarioId: 'u2' }, ctx)).toBe(false)
    expect(eventoVisivelParaUsuario('notificacao.nova', 'NotificacaoEquipe', {}, ctx)).toBe(false)
    expect(eventoVisivelParaUsuario('notificacao.nova', 'NotificacaoEquipe', { destinatarioUsuarioId: 'u2' }, { ...ctx, role: 'gestor' })).toBe(false)
  })
  it('mantém o filtro de atendimentos da profissional e protege eventos financeiros', () => {
    expect(eventoVisivelParaUsuario('agendamento.criado', 'Agendamento', { profissionalId: 'p1' }, ctx)).toBe(true)
    expect(eventoVisivelParaUsuario('agendamento.criado', 'Agendamento', { profissionalId: 'p2' }, ctx)).toBe(false)
    expect(eventoVisivelParaUsuario('caixa.fechado', 'FechamentoCaixa', {}, { ...ctx, role: 'recepcionista' })).toBe(false)
  })
})
