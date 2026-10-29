import type { ConfigFeriado, ConfigHorarioDia } from './clients/configuracoes-client'

/** Minutos desde 00:00 → `09:30`. */
export function minutosParaHora(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** `09:30` → minutos desde 00:00; `null` quando o texto não é uma hora. */
export function horaParaMinutos(hora: string): number | null {
  const achou = /^(\d{1,2}):(\d{2})$/.exec(hora.trim())
  if (!achou) return null
  const h = Number(achou[1])
  const m = Number(achou[2])
  if (h > 24 || m > 59) return null
  return h * 60 + m
}

/** `1440` → `1 dia`, `120` → `2 h`, `45` → `45 min`, `0` → `Nenhuma`. */
export function formatarDuracao(min: number): string {
  if (min === 0) return 'Nenhuma'
  if (min % 1440 === 0) return min === 1440 ? '1 dia' : `${min / 1440} dias`
  if (min % 60 === 0) return `${min / 60} h`
  return `${min} min`
}

/** Texto digitado em reais (`100`, `100,50`) → centavos; `null` quando não é número válido. */
export function reaisParaCentavos(texto: string): number | null {
  const limpo = texto.trim().replace(/^R\$\s*/, '').replace(/\./g, '').replace(',', '.')
  if (!limpo || !/^-?\d+(\.\d{1,2})?$/.test(limpo)) return null
  return Math.round(Number(limpo) * 100)
}

/** Centavos → texto do campo (`10000` → `100,00`). */
export function centavosParaCampo(centavos: number): string {
  return (centavos / 100).toFixed(2).replace('.', ',')
}

export const DIAS_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'] as const
export const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const

/** `2026-11-20` → `20/11`. Datas de feriado são civis (`YYYY-MM-DD`): nada de `Date` do navegador. */
export function dataCurta(civil: string): string {
  const [, mes, dia] = civil.split('-')
  return `${dia}/${mes}`
}

/** `2026-11-20` → `sexta` (dia da semana de uma data civil, sem fuso). */
export function diaDaSemanaCivil(civil: string): string {
  const [a, m, d] = civil.split('-').map(Number)
  const indice = new Date(Date.UTC(a, m - 1, d)).getUTCDay()
  return DIAS_SEMANA[indice].toLowerCase()
}

/** Resumo do funcionamento para o celular: `Ter a Sáb · 09:00 às 19:00`. */
export function resumoHorario(dias: readonly ConfigHorarioDia[]): string {
  const abertos = [...dias].filter((d) => d.abreMin !== null && d.fechaMin !== null).sort((a, b) => a.diaSemana - b.diaSemana)
  if (abertos.length === 0) return 'Fechado todos os dias'
  const faixas = new Set(abertos.map((d) => `${d.abreMin}-${d.fechaMin}`))
  const indices = abertos.map((d) => d.diaSemana)
  const seguidos = indices.every((v, i) => i === 0 || v === indices[i - 1] + 1)
  const dias_ =
    abertos.length === 7
      ? 'Todos os dias'
      : seguidos && abertos.length > 2
        ? `${DIAS_CURTOS[indices[0]]} a ${DIAS_CURTOS[indices[indices.length - 1]]}`
        : indices.map((i) => DIAS_CURTOS[i]).join(', ')
  if (faixas.size > 1) return `${dias_} · horários variam`
  const primeiro = abertos[0]
  return `${dias_} · ${minutosParaHora(primeiro.abreMin as number)} às ${minutosParaHora(primeiro.fechaMin as number)}`
}

export function descreverFeriado(f: ConfigFeriado): string {
  const quando = f.fechado || f.abreMin === null || f.fechaMin === null ? 'fechado' : `${minutosParaHora(f.abreMin)}–${minutosParaHora(f.fechaMin)}`
  return `${dataCurta(f.data)} ${f.nome} (${quando})`
}

/** Os fusos do Brasil (IANA). O servidor valida; aqui só se oferece o que faz sentido para o salão. */
export const FUSOS_BRASIL: ReadonlyArray<{ id: string; rotulo: string }> = [
  { id: 'America/Sao_Paulo', rotulo: 'Brasília (São Paulo, Rio, Sul)' },
  { id: 'America/Bahia', rotulo: 'Bahia' },
  { id: 'America/Fortaleza', rotulo: 'Fortaleza' },
  { id: 'America/Recife', rotulo: 'Recife' },
  { id: 'America/Belem', rotulo: 'Belém' },
  { id: 'America/Maceio', rotulo: 'Maceió' },
  { id: 'America/Araguaina', rotulo: 'Tocantins' },
  { id: 'America/Cuiaba', rotulo: 'Cuiabá (MT)' },
  { id: 'America/Campo_Grande', rotulo: 'Campo Grande (MS)' },
  { id: 'America/Manaus', rotulo: 'Manaus' },
  { id: 'America/Porto_Velho', rotulo: 'Porto Velho' },
  { id: 'America/Boa_Vista', rotulo: 'Boa Vista' },
  { id: 'America/Rio_Branco', rotulo: 'Rio Branco' },
  { id: 'America/Noronha', rotulo: 'Fernando de Noronha' },
]

/** Quando e quem: instante ISO no fuso do salão (sem fuso conhecido, Brasília, como o selo de leitura). */
export function formatarQuando(instanteIso: string, fuso: string | null): string {
  const data = new Date(instanteIso)
  if (Number.isNaN(data.getTime())) return ''
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: fuso ?? 'America/Sao_Paulo',
    }).format(data)
  } catch {
    return ''
  }
}
