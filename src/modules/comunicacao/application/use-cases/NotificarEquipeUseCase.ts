type Event = { eventType: string; aggregateId: string; payload: Record<string, unknown> }
export type NotificationPlan = { tipo: 'reserva.nova' | 'reserva.cancelada' | 'reserva.remarcada' | 'mensagem.falhou' | 'caixa.diferenca'; recursoId: string; profissionalId: string | null }
export function planejarNotificacao(event: Event): NotificationPlan | null {
  const id = event.payload.profissionalId
  if (event.eventType === 'agendamento.criado' && typeof id === 'string' && id) return { tipo: 'reserva.nova', recursoId: event.aggregateId, profissionalId: id }
  if (event.eventType === 'agendamento.alterado' && typeof id === 'string' && id) {
    if (event.payload.motivo === 'cancelado') return { tipo: 'reserva.cancelada', recursoId: event.aggregateId, profissionalId: id }
    if (event.payload.motivo === 'reagendado') return { tipo: 'reserva.remarcada', recursoId: event.aggregateId, profissionalId: id }
  }
  if (event.eventType === 'mensagem.status' && event.payload.status === 'FALHOU') return { tipo: 'mensagem.falhou', recursoId: event.aggregateId, profissionalId: null }
  if (event.eventType === 'caixa.fechado' && event.payload.temDiferenca === true) return { tipo: 'caixa.diferenca', recursoId: event.aggregateId, profissionalId: null }
  return null
}

export interface NotificarEquipePort {
  destinatarios(profissionalId: string | null): Promise<string[]>
  criar(destinatarioUsuarioId: string, tipo: NotificationPlan['tipo'], recursoId: string): Promise<string>
}
export async function notificarEquipe(tx: NotificarEquipePort, event: Event) {
  const plan = planejarNotificacao(event)
  if (!plan) return []
  const recipients = await tx.destinatarios(plan.profissionalId)
  const created: Array<{ id: string; destinatarioUsuarioId: string }> = []
  for (const destinatarioUsuarioId of new Set(recipients)) {
    const id = await tx.criar(destinatarioUsuarioId, plan.tipo, plan.recursoId)
    created.push({ id, destinatarioUsuarioId })
  }
  return created
}

const descricoes: Record<string, { titulo: string; texto: string; recurso: string }> = {
  'reserva.nova': { titulo: 'Nova reserva', texto: 'Um novo horário foi reservado para você.', recurso: 'agendamento' },
  'reserva.cancelada': { titulo: 'Reserva cancelada', texto: 'Um horário seu foi cancelado.', recurso: 'agendamento' },
  'reserva.remarcada': { titulo: 'Reserva remarcada', texto: 'Um horário seu foi remarcado.', recurso: 'agendamento' },
  'mensagem.falhou': { titulo: 'Falha no envio', texto: 'Uma mensagem não foi enviada.', recurso: 'mensagem' },
  'caixa.diferenca': { titulo: 'Diferença no caixa', texto: 'O fechamento de caixa apresentou diferença.', recurso: 'caixa' },
  'lista-espera.vaga': { titulo: 'Vaga disponível', texto: 'Uma vaga está disponível.', recurso: 'lista-espera' },
  'repasse.vence': { titulo: 'Repasse a vencer', texto: 'Um repasse está próximo do vencimento.', recurso: 'repasse' },
  'robo.pediu_pessoa': { titulo: 'Conversa precisa de atenção', texto: 'Uma cliente pediu atendimento da equipe.', recurso: 'conversa' },
}
export function apresentarNotificacao(row: { id: string; tipo: string; recursoId: string; criadoEm: Date; lidaEm: Date | null }) {
  const descricao = descricoes[row.tipo]
  if (!descricao) throw new Error('Tipo de notificação desconhecido')
  return { id: row.id, tipo: row.tipo, titulo: descricao.titulo, texto: descricao.texto, recurso: { tipo: descricao.recurso, id: row.recursoId }, criadaEm: row.criadoEm.toISOString(), lidaEm: row.lidaEm?.toISOString() ?? null }
}
