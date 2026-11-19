import { toCivilDate } from '@/shared/civil-time'

export function apropriarPorDias(inicio: string, fim: string, mensal: Record<string, number>) {
  toCivilDate(inicio)
  toCivilDate(fim)
  if (inicio > fim) throw new Error('Intervalo inválido')
  const contagem: Record<string, number> = {}
  for (let n = Date.parse(inicio + 'T00:00:00Z'), end = Date.parse(fim + 'T00:00:00Z'); n <= end; n += 86400000) {
    const mes = new Date(n).toISOString().slice(0, 7)
    contagem[mes] = (contagem[mes] ?? 0) + 1
  }
  return Math.round(
    Object.entries(contagem).reduce((s, [mes, dias]) => {
      const [y, m] = mes.split('-').map(Number)
      const total = new Date(Date.UTC(y, m, 0)).getUTCDate()
      return s + ((mensal[mes] ?? 0) * dias) / total
    }, 0),
  )
}

export function janelaVisao(periodo: string, ref: string) {
  toCivilDate(ref)
  const date = new Date(ref + 'T00:00:00Z')
  const y = date.getUTCFullYear()
  const m = date.getUTCMonth()
  const format = (d: Date) => d.toISOString().slice(0, 10)
  if (periodo === 'semana') {
    const de = new Date(date.getTime() - ((date.getUTCDay() + 6) % 7) * 86400000)
    const ate = new Date(de.getTime() + 6 * 86400000)
    return {
      de: format(de),
      ate: format(ate),
      anteriorDe: format(new Date(de.getTime() - 7 * 86400000)),
      anteriorAte: format(new Date(de.getTime() - 86400000)),
    }
  }
  if (periodo === 'mes') {
    return {
      de: format(new Date(Date.UTC(y, m, 1))),
      ate: format(new Date(Date.UTC(y, m + 1, 0))),
      anteriorDe: format(new Date(Date.UTC(y, m - 1, 1))),
      anteriorAte: format(new Date(Date.UTC(y, m, 0))),
    }
  }
  if (periodo === 'ano') {
    return {
      de: `${y}-01-01`,
      ate: `${y}-12-31`,
      anteriorDe: `${y - 1}-01-01`,
      anteriorAte: `${y - 1}-12-31`,
    }
  }
  throw new Error('Período inválido')
}

export function acumuladoPrevisto(dias: string[], uteis: string[], hoje: string, receitas: Record<string, number>) {
  let atual = 0
  let projetado = 0
  const n = uteis.filter((d) => d <= hoje).length
  const total = dias.filter((d) => d <= hoje).reduce((s, d) => s + (receitas[d] ?? 0), 0)
  const media = n ? total / n : null
  return dias.map((data) => {
    if (data <= hoje) {
      atual += receitas[data] ?? 0
      projetado = atual
      return { data, realizado: atual / 100, previsto: null }
    }
    if (media !== null) {
      if (uteis.includes(data)) projetado += media
      return { data, realizado: null, previsto: Math.round(projetado) / 100 }
    }
    return { data, realizado: null, previsto: null }
  })
}

export function dividirEmBlocos(de: string, ate: string, partes = 4): Array<{ de: string; ate: string }> {
  const dias: string[] = []
  for (let n = Date.parse(de + 'T00:00:00Z'), end = Date.parse(ate + 'T00:00:00Z'); n <= end; n += 86400000) {
    dias.push(new Date(n).toISOString().slice(0, 10))
  }
  if (dias.length === 0) return []
  const out: Array<{ de: string; ate: string }> = []
  for (let b = 0; b < partes; b++) {
    const startIdx = Math.floor((b * dias.length) / partes)
    const endIdx = Math.floor(((b + 1) * dias.length) / partes) - 1
    if (startIdx <= endIdx) out.push({ de: dias[startIdx], ate: dias[endIdx] })
  }
  return out
}

export function seriesSemanaisPeriodo(de: string, ate: string, dailyCentavos: Record<string, number>): number[] {
  const blocos = dividirEmBlocos(de, ate, 4)
  return blocos.map((b) => {
    let soma = 0
    for (let n = Date.parse(b.de + 'T00:00:00Z'), end = Date.parse(b.ate + 'T00:00:00Z'); n <= end; n += 86400000) {
      const d = new Date(n).toISOString().slice(0, 10)
      soma += dailyCentavos[d] ?? 0
    }
    return Math.round(soma) / 100
  })
}

export function agruparOrigensClientes(
  origens: Array<string | null | undefined>,
): Array<{ origem: string; quantidade: number; pct: number }> {
  if (origens.length === 0) return []
  const counts = new Map<string, number>()
  for (const raw of origens) {
    const chave = raw && raw.trim() ? raw.trim().toLowerCase() : 'nao_informada'
    counts.set(chave, (counts.get(chave) ?? 0) + 1)
  }
  const total = origens.length
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([origem, quantidade]) => ({
      origem,
      quantidade,
      pct: Math.round((quantidade / total) * 100),
    }))
}

const DIAS_SEMANA_LONGOS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

export function calcularJanelaOciosa(
  porHora: Array<{ diaSemana: number; hora: number; pct: number }>,
  ticketMedioReais: number,
): {
  rotulo: string
  ocupacaoPct: number
  potencialReais: number
  diaSemana: number
  horaInicio: number
  horaFim: number
} | null {
  if (porHora.length === 0) return null
  const byDay = new Map<number, Array<{ hora: number; pct: number }>>()
  for (const item of porHora) {
    const list = byDay.get(item.diaSemana) ?? []
    list.push({ hora: item.hora, pct: item.pct })
    byDay.set(item.diaSemana, list)
  }

  let best: {
    diaSemana: number
    horaInicio: number
    horaFim: number
    ocupacaoPct: number
    hoursCount: number
  } | null = null

  for (const [diaSemana, entries] of byDay.entries()) {
    const sorted = [...entries].sort((a, b) => a.hora - b.hora)
    const span = Math.min(3, sorted.length)
    for (let i = 0; i <= sorted.length - span; i++) {
      const slice = sorted.slice(i, i + span)
      const avg = Math.round(slice.reduce((s, x) => s + x.pct, 0) / slice.length)
      if (!best || avg < best.ocupacaoPct) {
        best = {
          diaSemana,
          horaInicio: slice[0].hora,
          horaFim: slice[slice.length - 1].hora + 1,
          ocupacaoPct: avg,
          hoursCount: slice.length,
        }
      }
    }
  }

  if (!best || best.ocupacaoPct >= 80) return null
  const folgaPct = Math.max(10, 75 - best.ocupacaoPct)
  const atendimentosPossiveisMes = Math.max(2, Math.round((folgaPct / 100) * best.hoursCount * 4))
  const ticketBase = ticketMedioReais > 0 ? ticketMedioReais : 120
  return {
    diaSemana: best.diaSemana,
    horaInicio: best.horaInicio,
    horaFim: best.horaFim,
    ocupacaoPct: best.ocupacaoPct,
    potencialReais: Math.round(atendimentosPossiveisMes * ticketBase),
    rotulo: `${DIAS_SEMANA_LONGOS[best.diaSemana] ?? 'Dia'} · ${best.horaInicio}h às ${best.horaFim}h (${best.ocupacaoPct}% ocupada)`,
  }
}

export function serieMensalClientes(
  ateCivil: string,
  agendamentos: Array<{ dataCivil: string; clienteId: string; status: string }>,
): Array<{ mes: string; recorrentes: number; novas: number }> {
  const [y, m] = ateCivil.slice(0, 7).split('-').map(Number)
  const meses: string[] = []
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1))
    meses.push(d.toISOString().slice(0, 7))
  }

  const finalized = agendamentos.filter((a) => a.status === 'finalizado')
  const firstMonth = new Map<string, string>()
  for (const a of finalized) {
    const ym = a.dataCivil.slice(0, 7)
    const prev = firstMonth.get(a.clienteId)
    if (!prev || ym < prev) firstMonth.set(a.clienteId, ym)
  }

  return meses.map((mes) => {
    const visited = new Set(finalized.filter((a) => a.dataCivil.slice(0, 7) === mes).map((a) => a.clienteId))
    let novas = 0
    for (const clienteId of visited) {
      if (firstMonth.get(clienteId) === mes) novas++
    }
    return { mes, recorrentes: visited.size - novas, novas }
  })
}
