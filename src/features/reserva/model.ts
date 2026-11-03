import { formatBRL } from '@/components/v3'
import { somarDias } from '@/features/inicio/hoje-model'
import type { AdicionalVitrine, DisponibilidadeDia, NivelDoDia, Origem, ServicoVitrine, TipoCuidado } from './clients/reserva-client'

export { somarDias }

const MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const MES_LONGO = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const SEMANA_CURTA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

const utc = (data: string) => new Date(Date.UTC(Number(data.slice(0, 4)), Number(data.slice(5, 7)) - 1, Number(data.slice(8, 10)), 12))
export const diaDaSemana = (data: string) => utc(data).getUTCDay()
export const domingoDa = (data: string) => somarDias(data, -diaDaSemana(data))
export const mesDe = (data: string) => data.slice(0, 7)

/** "Hoje" do salão no fuso dele; o navegador da cliente pode estar em outro fuso. */
export function hojeNoFuso(timeZone: string | null, agora: Date = new Date()): string {
  const partes = new Intl.DateTimeFormat('en-CA', { timeZone: timeZone ?? 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(agora)
  const v = (t: string) => partes.find((p) => p.type === t)?.value ?? ''
  return `${v('year')}-${v('month')}-${v('day')}`
}

/** Duração como no lab: `45 min`, `1h`, `1h30`. */
export function duracao(min: number): string {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${h}h${m ? String(m).padStart(2, '0') : ''}`
}

/** Preço do cartão da vitrine: `R$ 90` (sem centavos quando inteiros), `R$ 92,50`. */
export function precoCurto(valor: number): string {
  return formatBRL(valor).replace(/,00$/, '')
}

/** `Outubro 2026`. */
export function mesEAno(data: string): string {
  return `${MES_LONGO[Number(data.slice(5, 7)) - 1]} ${data.slice(0, 4)}`
}

/** Rótulo do dia do lab (`dayLbl`): `Hoje, 28 out`, `Amanhã, 29 out`, `Qua, 4 nov`. */
export function rotuloDoDia(data: string, hoje: string): string {
  const resto = `${Number(data.slice(8, 10))} ${MES_CURTO[Number(data.slice(5, 7)) - 1]}`
  if (data === hoje) return `Hoje, ${resto}`
  if (data === somarDias(hoje, 1)) return `Amanhã, ${resto}`
  return `${SEMANA_CURTA[diaDaSemana(data)]}, ${resto}`
}

/** Selo do cartão: `Hoje 16:15`, `Amanhã 09:00`, `Sex 09:00` (até 6 dias), `12 nov 09:00`. */
export function rotuloProximo(inicio: string, hoje: string): string {
  const data = inicio.slice(0, 10)
  const hora = inicio.slice(11, 16)
  if (data === hoje) return `Hoje ${hora}`
  if (data === somarDias(hoje, 1)) return `Amanhã ${hora}`
  if (data <= somarDias(hoje, 6)) return `${SEMANA_CURTA[diaDaSemana(data)]} ${hora}`
  return `${Number(data.slice(8, 10))} ${MES_CURTO[Number(data.slice(5, 7)) - 1]} ${hora}`
}

/** Dia da semana curto, para "Seg depois do seu". */
export const semanaCurta = (data: string) => SEMANA_CURTA[diaDaSemana(data)]

/** Data curta: `26 dez`, `2 jan` (para "agenda até 26 dez" do calendário). */
export function dataCurta(data: string): string {
  const diaNum = Number(data.slice(8, 10))
  const mesIndex = Number(data.slice(5, 7)) - 1
  return `${diaNum} ${MES_CURTO[mesIndex]}`
}

export interface Escolha {
  servico: ServicoVitrine
  adicionais: AdicionalVitrine[]
}

/**
 * Estimativa do carrinho antes de reservar (serviço + adicionais da vitrine), somada em centavos.
 * O valor que vale é o do recibo do servidor, mostrado na confirmação.
 */
export function totalEstimado({ servico, adicionais }: Escolha): number {
  const centavos = [servico.preco, ...adicionais.map((a) => a.preco)].reduce((t, v) => t + Math.round(v * 100), 0)
  return centavos / 100
}

export function duracaoTotal({ servico, adicionais }: Escolha): number {
  return servico.duracaoMin + adicionais.reduce((t, a) => t + a.duracaoMin, 0)
}

export interface HorarioLivre {
  inicio: string
  hora: string
  profissionalId: string
}

/** Um botão por hora: sem preferência, a primeira profissional livre naquele horário atende. */
export function horariosUnicos(dia: DisponibilidadeDia): HorarioLivre[] {
  const vistos = new Map<string, HorarioLivre>()
  for (const h of [...dia.horarios].sort((a, b) => a.inicio.localeCompare(b.inicio))) {
    if (!vistos.has(h.inicio)) vistos.set(h.inicio, { inicio: h.inicio, hora: h.inicio.slice(11, 16), profissionalId: h.profissionalId })
  }
  return [...vistos.values()]
}

export type Turno = 'Manhã' | 'Tarde' | 'Noite'
export function turnoDe(hora: string): Turno {
  const h = Number(hora.slice(0, 2))
  return h < 12 ? 'Manhã' : h < 18 ? 'Tarde' : 'Noite'
}

export function porTurno(horarios: HorarioLivre[]): Array<[Turno, HorarioLivre[]]> {
  return (['Manhã', 'Tarde', 'Noite'] as const).map((t) => [t, horarios.filter((h) => turnoDe(h.hora) === t)] as [Turno, HorarioLivre[]]).filter(([, l]) => l.length > 0)
}

/** Um dia só pode ser tocado se tem horário, ou se está lotado com lista de espera aberta (fora da janela vem sem lista). */
export function diaClicavel(nivel: NivelDoDia | undefined, listaEspera: boolean, data: string, hoje: string): boolean {
  if (data < hoje || !nivel) return false
  if (nivel === 'livre' || nivel === 'pouco') return true
  return nivel === 'lotado' && listaEspera
}

export const ORIGENS: ReadonlyArray<readonly [Origem, string]> = [
  ['instagram', 'Instagram'],
  ['indicacao', 'Indicação'],
  ['google', 'Google'],
  ['passou_na_frente', 'Passei na frente'],
  ['outro', 'Outro'],
]

export const CUIDADOS: ReadonlyArray<readonly [string, TipoCuidado]> = [
  ['Alergia a henna', 'alergia'],
  ['Alergia a esmalte ou acetona', 'alergia'],
  ['Química recente', 'quimica'],
  ['Gestante', 'gestacao'],
  ['Pele sensível', 'sensibilidade'],
  ['Couro cabeludo sensível', 'sensibilidade'],
]

export const telefoneValido = (tel: string) => tel.replace(/\D/g, '').length >= 10

/** `(47) 9••••-4410`: o número da própria cliente, sem expor tudo na tela. */
export function telefoneMascarado(tel: string): string {
  const d = tel.replace(/\D/g, '')
  if (d.length < 10) return tel
  return `(${d.slice(0, 2)}) ${d.slice(2, 3)}••••-${d.slice(-4)}`
}

export function linkMaps(endereco: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(endereco)}`
}

export function linkWaze(endereco: string): string {
  return `https://waze.com/ul?q=${encodeURIComponent(endereco)}&navigate=yes`
}

const icsData = (civil: string) => civil.replace(/[-:]/g, '').slice(0, 13) + '00'

/** Arquivo de calendário (.ics) com o horário civil do salão e lembrete 1 dia antes. */
export function arquivoIcs(p: { inicio: string; duracaoMin: number; titulo: string; local: string | null; timeZone: string | null }): string {
  const [data, hora] = p.inicio.split('T')
  const total = Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5)) + p.duracaoMin
  const fim = `${somarDias(data, Math.floor(total / 1440))}T${String(Math.floor((total % 1440) / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
  const tz = p.timeZone ?? 'America/Sao_Paulo'
  const esc = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n')
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Fechou//Reserva//PT',
    'BEGIN:VEVENT',
    `UID:${icsData(p.inicio)}-${Math.random().toString(36).slice(2)}@fechou`,
    `DTSTART;TZID=${tz}:${icsData(p.inicio)}`,
    `DTEND;TZID=${tz}:${icsData(fim)}`,
    `SUMMARY:${esc(p.titulo)}`,
    ...(p.local ? [`LOCATION:${esc(p.local)}`] : []),
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(p.titulo)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
}

/** Cor da capa sem foto (lab `photo()`): gradiente da categoria. */
export const GRADIENTE: Record<string, string> = {
  unhas: 'linear-gradient(160deg,#F6C6C3,#E9A3B4)',
  cabelo: 'linear-gradient(160deg,#E8D2B8,#C9A27E)',
  cilios: 'linear-gradient(160deg,#D9CBF6,#B5A2E8)',
  sobrancelha: 'linear-gradient(160deg,#E6D5CC,#C7A99A)',
  estetica: 'linear-gradient(160deg,#CFE8DD,#9CCBB6)',
  outro: 'linear-gradient(160deg,#CFE8DD,#9CCBB6)',
}
export const gradienteDe = (categoria: string) => {
  const chave = categoria.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
  return GRADIENTE[chave] ?? GRADIENTE.outro
}
