type AgendamentoComDuracao = {
  duracaoMinutos?: number | null
  servico?: { duracaoMinutos?: number | null } | null
  adicionais?: Array<{ adicional?: { duracaoMinutos?: number | null } | null }>
}

export function duracaoTotalAgendamento(agendamento: AgendamentoComDuracao): number {
  if (Number.isInteger(agendamento.duracaoMinutos) && (agendamento.duracaoMinutos ?? 0) > 0) {
    return agendamento.duracaoMinutos as number
  }

  const duracaoServico = agendamento.servico?.duracaoMinutos ?? 30
  const duracaoAdicionais = agendamento.adicionais?.reduce(
    (total, item) => total + (item.adicional?.duracaoMinutos ?? 0),
    0,
  ) ?? 0

  return duracaoServico + duracaoAdicionais
}
