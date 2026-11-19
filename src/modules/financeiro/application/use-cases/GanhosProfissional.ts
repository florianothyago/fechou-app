import { instantToCivilDateTime, toIanaTimeZone, toInstant } from '@/shared/civil-time'
import { parseCivilDate } from '@/shared/civil-time/agenda-time'
import { ValidationError } from '@/shared/errors/domain-errors'

const key = (date: Date) => date.toISOString().slice(0, 10)
const round = (n: number) => Math.round(n * 100) / 100

export function janelaGanhos(periodo: string, ref: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ref)) throw new ValidationError('Data inválida')
  const d = parseCivilDate(ref)
  const start = new Date(d)
  let end = new Date(d)
  if (periodo === 'semana') {
    start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7))
    end = new Date(start)
    end.setUTCDate(end.getUTCDate() + 6)
  } else if (periodo === 'mes') {
    start.setUTCDate(1)
    end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0))
  } else if (periodo !== 'dia') throw new ValidationError('Período inválido')
  return { de: key(start), ate: key(end) }
}

type Appointment = {
  id: string
  profissionalId: string
  cliente: { id: string; nome: string }
  servico: { id: string; nome: string }
  pagamento: { dataPagamento: Date; valorGorjeta: number }
}
type Entry = { valor: number; tipoMovimento: string; agendamento: Appointment }

export function montarGanhos(
  periodo: { de: string; ate: string },
  timeZone: string,
  profissionalId: string,
  entries: Entry[],
  saldoAPagar: number,
) {
  const zone = toIanaTimeZone(timeZone)
  const grouped = new Map<string, { agendamento: Appointment; valor: number }>()
  for (const entry of entries) {
    const existing = grouped.get(entry.agendamento.id) ?? { agendamento: entry.agendamento, valor: 0 }
    existing.valor = round(existing.valor - entry.valor)
    grouped.set(entry.agendamento.id, existing)
  }
  const recibos = [...grouped.values()]
    .filter((x) => x.valor !== 0)
    .map(({ agendamento: a, valor }) => {
      const data = instantToCivilDateTime(toInstant(a.pagamento.dataPagamento), zone).slice(0, 16)
      const gorjeta = a.profissionalId === profissionalId ? Math.min(Math.max(valor, 0), a.pagamento.valorGorjeta) : 0
      return { agendamentoId: a.id, data, cliente: a.cliente, servico: a.servico, minhaParte: valor, gorjeta }
    })
    .sort((a, b) => b.data.localeCompare(a.data) || a.agendamentoId.localeCompare(b.agendamentoId))

  const series = new Map<string, number>()
  const last = parseCivilDate(periodo.ate)
  for (const d = parseCivilDate(periodo.de); d <= last; d.setUTCDate(d.getUTCDate() + 1)) series.set(key(d), 0)
  for (const receipt of recibos) {
    series.set(receipt.data.slice(0, 10), round((series.get(receipt.data.slice(0, 10)) ?? 0) + receipt.minhaParte))
  }
  const total = round(recibos.reduce((sum, r) => sum + r.minhaParte, 0))
  const gorjetas = round(recibos.reduce((sum, r) => sum + r.gorjeta, 0))
  return {
    periodo,
    total,
    comissoes: round(total - gorjetas),
    gorjetas,
    atendimentos: recibos.length,
    serie: [...series].map(([data, total]) => ({ data, total })),
    recibos,
    saldoAPagar,
  }
}

export function serieSemanal(serie: { data: string; total: number }[], periodo: { de: string; ate: string }) {
  const start = parseCivilDate(periodo.de)
  const end = parseCivilDate(periodo.ate)
  const rows: { semana: number; inicio: string; fim: string; valor: number }[] = []
  for (let i = 0; i < 5; i++) {
    const a = new Date(start.getTime() + i * 7 * 86400000)
    if (a > end) break
    const b = new Date(Math.min(end.getTime(), a.getTime() + 6 * 86400000))
    const inicio = key(a)
    const fim = key(b)
    rows.push({
      semana: i + 1,
      inicio,
      fim,
      valor: round(serie.filter((x) => x.data >= inicio && x.data <= fim).reduce((s, x) => s + x.total, 0)),
    })
  }
  return rows
}

export function calcularPrevisaoHoje(
  totalRealizado: number,
  atendimentosConcluidos: number,
  abertos: Array<{ precoServico: number; percentualComissao: number; comissaoFixa?: number }>,
) {
  const previstoRestanteHoje = round(
    abertos.reduce(
      (sum, item) =>
        sum + Math.max(0, item.comissaoFixa ?? 0) + Math.max(0, item.precoServico) * (Math.max(0, item.percentualComissao) / 100),
      0,
    ),
  )
  return {
    previstoRestanteHoje,
    previsaoAteFimDoDia: round(totalRealizado + previstoRestanteHoje),
    atendimentosTotaisDia: atendimentosConcluidos + abertos.length,
  }
}
