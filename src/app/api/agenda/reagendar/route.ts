import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'
import { minutosDoDia, parseLocalDateOnly, parseLocalDateTime } from '@/lib/agenda-time'

export const dynamic = 'force-dynamic'

function h2m(h: string): number {
  const [hr, min] = h.split(':').map(Number)
  return hr * 60 + (min || 0)
}

type AgendamentoComDuracao = {
  servico?: { duracaoMinutos: number } | null
  adicionais?: Array<{ adicional?: { duracaoMinutos: number } | null }>
}

function duracaoTotalAgendamento(agendamento: AgendamentoComDuracao): number {
  const duracaoServico = agendamento.servico?.duracaoMinutos ?? 30
  const duracaoAdicionais = agendamento.adicionais?.reduce(
    (total, item) => total + (item.adicional?.duracaoMinutos ?? 0),
    0,
  ) ?? 0

  return duracaoServico + duracaoAdicionais
}

export async function PUT(request: Request) {
  try {
    const body = await request.json()
    const { agendamentoId, novaData, novaHora, observacoes } = body
    if (!agendamentoId || !novaData || !novaHora) return NextResponse.json({ erro: 'agendamentoId, novaData e novaHora sao obrigatorios' }, { status: 400 })
    if (!/^\d{2}:\d{2}$/.test(novaHora)) return NextResponse.json({ erro: 'Formato de hora invalido (use HH:MM)' }, { status: 400 })

    const salonId = getSalonId(request)
    const agendamento = await db.agendamento.findFirst({
      where: { id: agendamentoId, salonId },
      include: {
        servico: { select: { duracaoMinutos: true } },
        adicionais: { include: { adicional: { select: { duracaoMinutos: true } } } },
      },
    })
    if (!agendamento) return NextResponse.json({ erro: 'Agendamento nao encontrado' }, { status: 404 })
    if (agendamento.status !== 'agendado') return NextResponse.json({ erro: `So e possivel reagendar agendamentos com status 'agendado'. Atual: ${agendamento.status}` }, { status: 400 })

    const novaDataHora = parseLocalDateTime(`${novaData}T${novaHora}:00`)
    if (isNaN(novaDataHora.getTime())) return NextResponse.json({ erro: 'Data/hora invalida' }, { status: 400 })

    const duracao = duracaoTotalAgendamento(agendamento)
    const novaInicio = h2m(novaHora)
    const novaFim = novaInicio + duracao

    const inicioDia = parseLocalDateOnly(novaData)
    const fimDia = new Date(inicioDia.getTime() + 24 * 60 * 60 * 1000)
    const agendamentosDoDia = await db.agendamento.findMany({
      where: { profissionalId: agendamento.profissionalId, dataHora: { gte: inicioDia, lt: fimDia }, status: 'agendado', id: { not: agendamentoId } },
      include: {
        servico: { select: { duracaoMinutos: true } },
        adicionais: { include: { adicional: { select: { duracaoMinutos: true } } } },
      },
    })

    for (const existente of agendamentosDoDia) {
      const exHora = minutosDoDia(existente.dataHora)
      const exFim = exHora + duracaoTotalAgendamento(existente)
      if (novaInicio < exFim && novaFim > exHora) {
        return NextResponse.json({ erro: `Conflito de horario: profissional ja tem agendamento as ${String(Math.floor(exHora / 60)).padStart(2, '0')}:${String(exHora % 60).padStart(2, '0')}` }, { status: 409 })
      }
    }

    const data: Record<string, unknown> = { dataHora: novaDataHora }
    if (observacoes !== undefined) data.observacoes = String(observacoes)
    await db.agendamento.update({ where: { id: agendamentoId }, data })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Erro ao reagendar:', error)
    return NextResponse.json({ erro: 'Erro interno' }, { status: 500 })
  }
}
