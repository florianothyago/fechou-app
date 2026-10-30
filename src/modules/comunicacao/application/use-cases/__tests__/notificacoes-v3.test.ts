import { describe, expect, it } from 'vitest'
import { planejarNotificacao } from '../NotificarEquipeUseCase'

describe('notificação da equipe', () => {
  it('direciona reserva nova e alterada somente à profissional do evento', () => {
    expect(planejarNotificacao({ eventType: 'agendamento.criado', aggregateId: 'a', payload: { profissionalId: 'p' } })).toEqual({ tipo: 'reserva.nova', recursoId: 'a', profissionalId: 'p' })
    expect(planejarNotificacao({ eventType: 'agendamento.alterado', aggregateId: 'a', payload: { profissionalId: 'p', motivo: 'cancelado' } })).toEqual({ tipo: 'reserva.cancelada', recursoId: 'a', profissionalId: 'p' })
    expect(planejarNotificacao({ eventType: 'agendamento.alterado', aggregateId: 'a', payload: { profissionalId: 'p', motivo: 'reagendado' } })).toEqual({ tipo: 'reserva.remarcada', recursoId: 'a', profissionalId: 'p' })
    expect(planejarNotificacao({ eventType: 'agendamento.criado', aggregateId: 'a', payload: {} })).toBeNull()
  })
  it('direciona falha de mensagem e diferença de caixa à gestora', () => {
    expect(planejarNotificacao({ eventType: 'mensagem.status', aggregateId: 'm', payload: { status: 'FALHOU' } })).toEqual({ tipo: 'mensagem.falhou', recursoId: 'm', profissionalId: null })
    expect(planejarNotificacao({ eventType: 'caixa.fechado', aggregateId: 'c', payload: { temDiferenca: true } })).toEqual({ tipo: 'caixa.diferenca', recursoId: 'c', profissionalId: null })
    expect(planejarNotificacao({ eventType: 'outro', aggregateId: 'a', payload: {} })).toBeNull()
  })
})

it('escreve aviso apenas para destinatário selecionado e vincula evento à notificação', async () => {
  const { notificarEquipe } = await import('../NotificarEquipeUseCase')
  const calls: unknown[] = []
  const result = await notificarEquipe({
    destinatarios: async (profissionalId: string | null) => profissionalId === 'p' ? ['u-p'] : ['u-gestora'],
    criar: async (destinatarioUsuarioId: string, tipo: string, recursoId: string) => {
      calls.push({ destinatarioUsuarioId, tipo, recursoId }); return `n-${destinatarioUsuarioId}`
    },
  }, { eventType: 'agendamento.criado', aggregateId: 'a', payload: { profissionalId: 'p' } })
  expect(calls).toEqual([{ destinatarioUsuarioId: 'u-p', tipo: 'reserva.nova', recursoId: 'a' }])
  expect(result).toEqual([{ id: 'n-u-p', destinatarioUsuarioId: 'u-p' }])
})

it('monta o aviso sem conteúdo privado e preserva o instante de leitura', async () => {
 const { apresentarNotificacao } = await import('../NotificarEquipeUseCase')
 expect(apresentarNotificacao({ id: 'n', tipo: 'reserva.cancelada', recursoId: 'a', criadoEm: new Date('2026-10-29T12:00:00Z'), lidaEm: null })).toEqual({ id: 'n', tipo: 'reserva.cancelada', titulo: 'Reserva cancelada', texto: 'Um horário seu foi cancelado.', recurso: { tipo: 'agendamento', id: 'a' }, criadaEm: '2026-10-29T12:00:00.000Z', lidaEm: null })
})
