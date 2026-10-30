import { dataCurta, diaDaSemanaENumero, horaDe, somarDias } from '@/features/inicio/hoje-model'

/**
 * Textos de Ganhos e Histórico da profissional. Só formatação: nenhum valor de dinheiro é somado ou dividido aqui
 * (totais vêm prontos do servidor). Datas civis já chegam no fuso do salão; o "hoje" é o do servidor.
 */

const MES_CURTO = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const MES_LONGO = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const REAIS_INTEIROS = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })

function dataUtc(data: string): Date {
  const [ano, mes, dia] = data.split('-').map(Number)
  return new Date(Date.UTC(ano, mes - 1, dia, 12))
}

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

/** `26 out`. */
function diaMes(data: string): string {
  return MES_CURTO.format(dataUtc(data)).replace('.', '').replace(' de ', ' ')
}

/** Subtítulo do período: `Semana de 26 out a 1 nov`, `Outubro de 2026` ou `Qua, 28 out`. */
export function tituloDoPeriodo(periodo: { de: string; ate: string }, tipo: 'dia' | 'semana' | 'mes'): string {
  if (tipo === 'mes') return capitalizar(MES_LONGO.format(dataUtc(periodo.de)))
  if (tipo === 'dia') return dataCurta(periodo.de)
  return `Semana de ${diaMes(periodo.de)} a ${diaMes(periodo.ate)}`
}

/** Cabeçalho de um dia em listas: `Hoje`, `Ontem` ou `Segunda, 26`. */
export function tituloDoDia(data: string, hoje: string): string {
  if (data === hoje) return 'Hoje'
  if (data === somarDias(hoje, -1)) return 'Ontem'
  if (data === somarDias(hoje, 1)) return 'Amanhã'
  return capitalizar(diaDaSemanaENumero(data))
}

/** Quando sai o próximo repasse: `Hoje às 17:00`, `Amanhã às 18:00` ou `Sex, 31 out às 18:00`. */
export function quandoDoRepasse(quando: string, hoje: string): string {
  const data = quando.slice(0, 10)
  const dia = data === hoje ? 'Hoje' : data === somarDias(hoje, 1) ? 'Amanhã' : dataCurta(data)
  return `${dia} às ${horaDe(quando)}`
}

/** Valor acima da barra do gráfico: reais sem centavos (`245`), como no lab. Zero não aparece. */
export function rotuloDaBarra(valor: number): string {
  return valor === 0 ? '' : REAIS_INTEIROS.format(valor)
}

/** Agrupa itens por data civil, mantendo a ordem de chegada dos dias. */
export function agruparPorDia<T>(itens: readonly T[], dataDe: (item: T) => string): Array<{ data: string; itens: T[] }> {
  const grupos = new Map<string, T[]>()
  for (const item of itens) {
    const data = dataDe(item)
    const lista = grupos.get(data)
    if (lista) lista.push(item)
    else grupos.set(data, [item])
  }
  return [...grupos].map(([data, lista]) => ({ data, itens: lista }))
}

/** `28/10/2026` (formato de `/api/profissional/agenda`) → `2026-10-28`. Formato inesperado volta como veio. */
export function dataCivilDeBr(data: string): string {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(data)
  return m ? `${m[3]}-${m[2]}-${m[1]}` : data
}
