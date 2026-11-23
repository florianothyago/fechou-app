// Funções puras da Visão geral (UI-FUND-03). Tudo que aparece na tela sai daqui,
// calculado só a partir da resposta de GET /api/financeiro/visao-geral.
import { formatBRL } from '@/components/v3/money'
import type { VisaoGeral } from '../api/visao-geral'

export type Periodo = 'mes' | 'ano'
type Ponto = VisaoGeral['acumulado'][number]

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** Data civil 'YYYY-MM-DD' lida em UTC, sem depender do fuso do navegador (C24). */
function civil(data: string) {
  const [a, m, d] = data.slice(0, 10).split('-').map(Number)
  return { ano: a, mes: m - 1, dia: d }
}

/** Reais sem centavos zerados: R$ 90 e R$ 89,90; negativo com "−" (C9, C15). */
export function money(v: number): string {
  return formatBRL(Math.round(v * 100) / 100).replace(/,00$/, '')
}

/** Reais inteiros para indicador grande, como o lab (`R$ 11.140`): os centavos cortavam o cartão estreito. */
export function moneyInteiro(v: number): string {
  return money(Math.round(v))
}

/** Rótulo curto de eixo: 950, 1,5 mil, 12 mil, 1,2 mi (C21). */
export function compacto(v: number): string {
  const s = v < 0 ? '−' : ''
  const a = Math.abs(v)
  const fmt = (n: number, casas: number) => n.toFixed(casas).replace('.', ',').replace(/,0$/, '')
  if (a >= 1_000_000) return `${s}${fmt(a / 1_000_000, 1)} mi`
  if (a >= 1000) return `${s}${fmt(a / 1000, a >= 10_000 ? 0 : 1)} mil`
  return `${s}${Math.round(a)}`
}

export type Tom = 'positivo' | 'negativo' | 'neutro'
export interface Variacao { texto: string; tom: Tom; direcao: 'alta' | 'queda' | null }

/** Variação contra o período anterior (C7, C8). */
export function formatarVariacao(v: number | null): Variacao {
  if (v === null || !Number.isFinite(v)) return { texto: 'sem comparação', tom: 'neutro', direcao: null }
  const abs = Math.abs(Math.round(v * 10) / 10).toString().replace('.', ',')
  if (Math.round(v * 10) === 0) return { texto: '0%', tom: 'neutro', direcao: null }
  return v > 0
    ? { texto: `+${abs}%`, tom: 'positivo', direcao: 'alta' }
    : { texto: `−${abs}%`, tom: 'negativo', direcao: 'queda' }
}

/** Intervalo e comparação a partir do período da resposta (C12, C24). */
export function rotuloPeriodo(periodo: VisaoGeral['periodo'], tipo: Periodo) {
  const de = civil(periodo.de)
  const ate = civil(periodo.ate)
  if (tipo === 'ano') {
    return { titulo: String(de.ano), intervalo: `${MESES[de.mes]} a ${MESES[ate.mes]} ${de.ano}`, comparacao: `comparando com ${de.ano - 1}` }
  }
  const anterior = (de.mes + 11) % 12
  return {
    titulo: MESES_LONGOS[de.mes][0].toUpperCase() + MESES_LONGOS[de.mes].slice(1),
    intervalo: `${de.dia} a ${ate.dia} ${MESES[ate.mes]}`,
    comparacao: `comparando com ${MESES_LONGOS[anterior]}`,
  }
}

export interface Previsao {
  realizado: number
  /** 'deve fechar' (em andamento), 'fechou' (encerrado) ou null (sem média, C5). */
  tipo: 'deve-fechar' | 'fechou' | null
  valor: number | null
  /** % da meta; null quando não há meta (C1). Texto real, sem limite. */
  pctMeta: number | null
  /** Largura da barra, limitada a 0–100 (C2). */
  barraRealizado: number
  barraPrevisto: number
}

/** Resumo de previsão e meta (C1–C5). */
export function resumoPrevisao(acumulado: Ponto[], meta: number | null): Previsao {
  const ultimoRealizado = [...acumulado].reverse().find(p => p.realizado !== null)?.realizado ?? 0
  const ultimoPrevisto = [...acumulado].reverse().find(p => p.previsto !== null)?.previsto ?? null
  const fim = acumulado[acumulado.length - 1]
  const tipo = ultimoPrevisto !== null ? 'deve-fechar' : fim && fim.realizado !== null ? 'fechou' : null
  const valor = tipo === 'deve-fechar' ? ultimoPrevisto : tipo === 'fechou' ? ultimoRealizado : null
  const temMeta = meta !== null && meta > 0
  const pct = (v: number) => Math.round((v / (meta as number)) * 100)
  const limita = (v: number) => Math.max(0, Math.min(100, v))
  const base = temMeta ? meta as number : Math.max(valor ?? 0, ultimoRealizado, 1)
  return {
    realizado: ultimoRealizado,
    tipo,
    valor,
    pctMeta: temMeta ? pct(valor ?? ultimoRealizado) : null,
    barraRealizado: limita((ultimoRealizado / base) * 100),
    barraPrevisto: limita(((valor ?? ultimoRealizado) / base) * 100),
  }
}

export interface PontoDiario { dia: number; valor: number; previsto: boolean }

/** Série diária do mês: realizado e trecho previsto (C3, C4). Último realizado abre o tracejado. */
export function serieDiaria(acumulado: Ponto[]) {
  const realizado: PontoDiario[] = []
  const previsto: PontoDiario[] = []
  for (const p of acumulado) {
    const dia = civil(p.data).dia
    if (p.realizado !== null) realizado.push({ dia, valor: p.realizado, previsto: false })
    else if (p.previsto !== null) previsto.push({ dia, valor: p.previsto, previsto: true })
  }
  const ponte = realizado[realizado.length - 1]
  return { realizado, previsto: previsto.length && ponte ? [ponte, ...previsto] : previsto, dias: acumulado.length }
}

export interface Mes { mes: string; valor: number | null; previsto: boolean }

/** Barras do ano: último acumulado do mês − último do mês anterior; mês só previsto em tom claro (C10, C11). */
export function serieMensal(acumulado: Ponto[]): Mes[] {
  const ultimo = new Map<number, Ponto>()
  const comRealizado = new Set<number>()
  for (const p of acumulado) {
    const m = civil(p.data).mes
    ultimo.set(m, p)
    if (p.realizado !== null) comRealizado.add(m)
  }
  const meses = [...ultimo.keys()].sort((a, b) => a - b)
  let anterior = 0
  return meses.map(m => {
    const p = ultimo.get(m) as Ponto
    const total = p.realizado ?? p.previsto
    if (total === null) return { mes: MESES[m], valor: null, previsto: false }
    const valor = total - anterior
    anterior = total
    return { mes: MESES[m], valor, previsto: !comRealizado.has(m) }
  })
}

/** Escala de eixo com zero incluído e topo arredondado (C10, C21). */
export function escalaEixo(min: number, max: number, divisoes = 4) {
  const lo = Math.min(0, min)
  const hi = Math.max(0, max)
  const passoBruto = (hi - lo || 1) / divisoes
  const mag = 10 ** Math.floor(Math.log10(passoBruto))
  const passo = [1, 2, 2.5, 5, 10].map(f => f * mag).find(p => p >= passoBruto) as number
  const inicio = Math.floor(lo / passo) * passo
  const fim = Math.ceil(hi / passo) * passo
  const marcas: number[] = []
  for (let v = inicio; v <= fim + passo / 2; v += passo) marcas.push(Math.round(v * 100) / 100)
  return { min: inicio, max: fim === inicio ? inicio + passo : fim, marcas }
}

const ORDEM_DIAS = [1, 2, 3, 4, 5, 6, 0]
const NOMES_DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

/** Limita a 0–100 (C18). */
export const limitarPct = (pct: number) => Math.max(0, Math.min(100, Math.round(pct)))

/** Grade dia × hora só com o que a API trouxe, seg→dom (C16, C17, C18). */
export function gradeOcupacao(itens: VisaoGeral['ocupacaoPorHora']) {
  const valores = new Map(itens.map(i => [`${i.diaSemana}:${i.hora}`, limitarPct(i.pct)]))
  const dias = ORDEM_DIAS.filter(d => itens.some(i => i.diaSemana === d)).map(d => ({ dia: d, nome: NOMES_DIAS[d] }))
  const horas = [...new Set(itens.map(i => i.hora))].sort((a, b) => a - b)
  const maximo = Math.max(0, ...valores.values())
  return { dias, horas, maximo, valor: (dia: number, hora: number) => valores.get(`${dia}:${hora}`) ?? null }
}

/**
 * Índice 1..7 da rampa --chart-seq-n, relativo ao maior valor do período (decisão de Thyago, 2026-11-18):
 * com ocupação baixa o mapa ainda mostra onde há mais movimento. O texto da célula segue com o % real.
 */
export function nivelRampa(pct: number, maximo = 100): number {
  if (maximo <= 0) return 1
  return Math.min(7, 1 + Math.floor((limitarPct(pct) / maximo) * 100 / (100 / 7)))
}

/** Ticket por profissional; null sem atendimento (C13). */
export const ticketDe = (faturamento: number, atendimentos: number) => (atendimentos > 0 ? faturamento / atendimentos : null)

/** Parte em % do total; null quando o total é zero (C14). */
export const pctDe = (parte: number, total: number) => (total > 0 ? Math.round((parte / total) * 100) : null)

/** Ranking de serviços: top N + resto agregado (C19). */
export function rankingServicos(servicos: VisaoGeral['servicos'], n = 7) {
  const ord = [...servicos].sort((a, b) => b.faturamento - a.faturamento)
  const resto = ord.slice(n)
  return {
    top: ord.slice(0, n),
    resto: resto.length ? { quantidade: resto.length, faturamento: resto.reduce((s, x) => s + x.faturamento, 0) } : null,
    maior: ord[0]?.faturamento ?? 0,
  }
}

/** Tipo do período pela própria resposta: durante a troca, o dado anterior continua coerente com seus rótulos (C23). */
export const tipoDoPeriodo = (periodo: VisaoGeral['periodo']): Periodo =>
  periodo.de.slice(5, 10) === '01-01' && periodo.ate.slice(5, 10) === '12-31' ? 'ano' : 'mes'

const ROTULOS_ORIGEM: Record<string, string> = {
  instagram: 'Instagram',
  indicacao: 'Indicação',
  link_reserva: 'Link de reserva',
  google: 'Google',
  balcao: 'Balcão',
  nao_informada: 'Balcão / Não informado',
}

export function formatarOrigem(origem: string): string {
  const chave = origem.trim().toLowerCase()
  if (ROTULOS_ORIGEM[chave]) return ROTULOS_ORIGEM[chave]
  const clean = origem.replace(/_/g, ' ')
  return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : 'Não informado'
}

export function formatarMesCurto(ym: string): string {
  const m = Number(ym.slice(5, 7))
  const name = MESES[m - 1]
  return name ? name.charAt(0).toUpperCase() + name.slice(1) : ym
}

export function prepararSerieAnterior(serie?: VisaoGeral['acumuladoAnterior'], maxDias?: number) {
  if (!serie?.length) return []
  const recortada = maxDias ? serie.slice(0, maxDias) : serie
  return recortada.map((pt, idx) => ({ day: idx + 1, value: pt.realizado, dateLabel: pt.data }))
}
