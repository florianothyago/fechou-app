// ============================================================
// calcDisponibilidade.ts — Módulo puro de slots e conflitos
// ============================================================
// Slots de 30min, conflito = sobreposição [a,b) ∩ [c,d)

import { minutosDoDia } from '@/lib/agenda-time'

export interface Slot {
  hora: string        // "09:00"
  minutos: number     // 540
}

export interface AgendamentoConflito {
  id: string
  profissionalId: string
  dataHora: Date | string
  duracaoMinutos: number
}

/**
 * Gera slots de 30 minutos entre horaAbertura e horaFechamento.
 * @param horaAbertura "08:00"
 * @param horaFechamento "20:00"
 * @returns Array de slots ordenados
 */
export function gerarSlots(horaAbertura: string, horaFechamento: string): Slot[] {
  const [abH, abM] = horaAbertura.split(':').map(Number)
  const [fcH, fcM] = horaFechamento.split(':').map(Number)
  const inicioMin = abH * 60 + abM
  const fimMin = fcH * 60 + fcM

  const slots: Slot[] = []
  for (let m = inicioMin; m < fimMin; m += 30) {
    const h = Math.floor(m / 60)
    const min = m % 60
    slots.push({
      hora: `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
      minutos: m,
    })
  }
  return slots
}

/**
 * Converte string "HH:MM" para minutos desde meia-noite.
 */
export function horaParaMinutos(hora: string): number {
  const [h, m] = hora.split(':').map(Number)
  return h * 60 + m
}

/**
 * Converte minutos desde meia-noite para string "HH:MM".
 */
export function minutosParaHora(minutos: number): string {
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/**
 * Verifica se dois intervalos [a, a+fimA) e [b, b+fimB) se sobrepõem.
 * Conflito existe quando a < b+fimB E b < a+fimA.
 */
export function temSobreposicao(
  inicioA: number, fimA: number,
  inicioB: number, fimB: number,
): boolean {
  return inicioA < fimB && inicioB < fimA
}

/**
 * Dado um horário de início e duração, calcula o minuto de término.
 */
export function calcularFimMinutos(inicioMinutos: number, duracaoMinutos: number): number {
  return inicioMinutos + duracaoMinutos
}

/**
 * Verifica se um profissional tem conflito de horário.
 * @param agendamentos Lista de agendamentos existentes do dia
 * @param profissionalId ID da profissional
 * @param inicioMinutos Início do novo agendamento em minutos
 * @param duracaoMinutos Duração do novo agendamento
 * @param ignorarAgendamentoId ID para ignorar (edição)
 * @returns true se há conflito
 */
export function verificarConflito(
  agendamentos: AgendamentoConflito[],
  profissionalId: string,
  inicioMinutos: number,
  duracaoMinutos: number,
  ignorarAgendamentoId?: string,
): boolean {
  const fimNovo = calcularFimMinutos(inicioMinutos, duracaoMinutos)

  for (const agend of agendamentos) {
    if (agend.profissionalId !== profissionalId) continue
    if (ignorarAgendamentoId && agend.id === ignorarAgendamentoId) continue

    const dt = new Date(agend.dataHora)
    const inicioExistente = minutosDoDia(dt)
    const fimExistente = calcularFimMinutos(inicioExistente, agend.duracaoMinutos)

    if (temSobreposicao(inicioMinutos, fimNovo, inicioExistente, fimExistente)) {
      return true
    }
  }
  return false
}

/**
 * Retorna os slots disponíveis para uma profissional em um dia.
 * @param slots Todos os slots do dia
 * @param agendamentos Agendamentos da profissional no dia
 * @param profissionalId ID da profissional
 * @param duracaoMinutos Duração do serviço
 * @returns Slots sem conflito
 */
export function slotsDisponiveis(
  slots: Slot[],
  agendamentos: AgendamentoConflito[],
  profissionalId: string,
  duracaoMinutos: number,
): Slot[] {
  return slots.filter(slot => {
    const fim = calcularFimMinutos(slot.minutos, duracaoMinutos)
    // Verifica se o slot + duração extrapolam o horário de funcionamento
    const ultimoSlot = slots[slots.length - 1]
    if (ultimoSlot && fim > calcularFimMinutos(ultimoSlot.minutos, 30)) {
      return false
    }
    return !verificarConflito(agendamentos, profissionalId, slot.minutos, duracaoMinutos)
  })
}
