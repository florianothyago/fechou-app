import { instantToCivilDateTime, toInstant, toIanaTimeZone } from '@/shared/civil-time'

/**
 * Formatação pt-BR e aritmética de data civil, sem regra de negócio nem tipo de área (UI-FUND-04 C).
 * Nada decide dia pelo relógio do navegador.
 */

const DOIS = (n: number) => String(n).padStart(2, '0')

/** `2026-10-28T10:30` → `10:30`. Datas civis já vêm no fuso do salão e não são reconvertidas. */
export function horaDe(civil: string): string {
  return civil.slice(11, 16)
}

export function minutosDoDia(civil: string): number {
  return Number(civil.slice(11, 13)) * 60 + Number(civil.slice(14, 16))
}

/** Soma minutos a uma data/hora civil, só com aritmética de calendário (sem fuso, sem `Date` local). */
export function somarMinutos(civil: string, minutos: number): string {
  const [ano, mes, dia] = civil.slice(0, 10).split('-').map(Number)
  const total = Date.UTC(ano, mes - 1, dia, Number(civil.slice(11, 13)), Number(civil.slice(14, 16))) + minutos * 60_000
  const d = new Date(total)
  return `${d.getUTCFullYear()}-${DOIS(d.getUTCMonth() + 1)}-${DOIS(d.getUTCDate())}T${DOIS(d.getUTCHours())}:${DOIS(d.getUTCMinutes())}`
}

export function somarDias(data: string, dias: number): string {
  return somarMinutos(`${data}T00:00`, dias * 1440).slice(0, 10)
}

/** `15h30`, `2h`, `45 min`. */
export function duracaoTexto(minutos: number): string {
  if (minutos < 60) return `${minutos} min`
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  return m ? `${h}h${DOIS(m)}` : `${h}h`
}

export function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? nome
}

export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return '?'
  const primeira = partes[0][0]
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : ''
  return (primeira + ultima).toUpperCase()
}

export function plural(n: number, singular: string, pluralTexto: string): string {
  return n === 1 ? singular : pluralTexto
}

/** Hora `HH:mm` de um instante ISO no fuso do salão (`null` = convenção legada, UTC). */
export function horaDoInstante(iso: string, timeZone: string | null): string {
  return horaDe(instantToCivilDateTime(toInstant(new Date(iso)), toIanaTimeZone(timeZone ?? 'UTC')))
}
function dataUtc(data: string): Date {
  const [ano, mes, dia] = data.split('-').map(Number)
  return new Date(Date.UTC(ano, mes - 1, dia, 12))
}

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

/** `Quarta, 28 de outubro`. */
export function dataExtensa(data: string): string {
  const partes = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(dataUtc(data))
  // "quarta-feira, 28 de outubro" → "Quarta, 28 de outubro" (texto do lab).
  return capitalizar(partes.replace('-feira', ''))
}

/** `Qua, 28 out`. */
export function dataCurta(data: string): string {
  const texto = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(dataUtc(data))
  return capitalizar(texto.replace(/\./g, '').replace(' de ', ' '))
}

/** `quinta, 29`. */
export function diaDaSemanaENumero(data: string): string {
  const semana = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' }).format(dataUtc(data)).replace('-feira', '')
  return `${semana}, ${Number(data.slice(8, 10))}`
}

/** `Seg`, `Ter`, … (rótulo curto do dia da semana). */
export function semanaCurta(data: string): string {
  return capitalizar(new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' }).format(dataUtc(data)).replace('.', ''))
}

/** Segunda a domingo da semana que contém `data`. */
export function diasDaSemana(data: string): string[] {
  const dow = dataUtc(data).getUTCDay() // 0 = domingo
  const desdeSegunda = (dow + 6) % 7
  const segunda = somarDias(data, -desdeSegunda)
  return Array.from({ length: 7 }, (_, i) => somarDias(segunda, i))
}

export function esperaTexto(minutos: number): string {
  return minutos < 1 ? 'chegou agora' : `chegou há ${minutos} min`
}

/** Link `wa.me`, com o texto já escrito quando houver; `null` sem telefone válido (10 a 13 dígitos; sem DDI vira +55). */
export function linkWhatsApp(telefone: string | null | undefined, texto?: string): string | null {
  const digitos = (telefone ?? '').replace(/\D/g, '')
  if (digitos.length < 10 || digitos.length > 13) return null
  const numero = digitos.length <= 11 ? `55${digitos}` : digitos
  return texto ? `https://wa.me/${numero}?text=${encodeURIComponent(texto)}` : `https://wa.me/${numero}`
}

/** Relógio do servidor no fuso do salão (formato do contrato do dia). */
export interface AgoraDoSalao {
  agora: string
  timeZone: string | null
}

/** "agora" em data/hora civil do salão. Salão sem fuso segue a convenção legada do servidor (relógio em UTC). */
export function agoraCivil(hoje: AgoraDoSalao): string {
  return instantToCivilDateTime(toInstant(new Date(hoje.agora)), toIanaTimeZone(hoje.timeZone ?? 'UTC'))
}

export function minutosAgora(hoje: AgoraDoSalao): number {
  return minutosDoDia(agoraCivil(hoje))
}
