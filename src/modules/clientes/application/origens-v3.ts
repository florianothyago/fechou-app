import { instantToCivilDate, toInstant, toIanaTimeZone } from '@/shared/civil-time'

type OrigemCliente = { origem: string | null; agendamentos: Array<{ createdAt: Date; origem: string | null; publicActorId: string | null }> }

/** Primeira reserva registrada é uma aproximação: clientes sem reserva não possuem data de criação. */
export function agregarOrigens(clientes: OrigemCliente[], mes: string, timeZone: string | null) {
 const totais = new Map<string, number>()
 for (const cliente of clientes) {
  const primeira = cliente.agendamentos[0]
  if (!primeira) continue
  const data = timeZone ? instantToCivilDate(toInstant(primeira.createdAt), toIanaTimeZone(timeZone)) : primeira.createdAt.toISOString().slice(0, 10)
  if (!data.startsWith(mes + '-')) continue
  const origem = cliente.origem || primeira.origem || (primeira.publicActorId ? 'link_reserva' : 'nao_informada')
  totais.set(origem, (totais.get(origem) ?? 0) + 1)
 }
 return { mes, base: 'primeira_reserva_registrada' as const, origens: [...totais].map(([origem, quantidade]) => ({ origem, quantidade })).sort((a,b)=>a.origem.localeCompare(b.origem)), total: [...totais.values()].reduce((a,b)=>a+b,0) }
}
