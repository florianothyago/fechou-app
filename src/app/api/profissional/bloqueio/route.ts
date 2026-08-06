import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getProfissionalId, getSalonId } from '@/lib/auth'
import { minutosDoDia, parseLocalDateOnly, parseLocalDateTime } from '@/lib/agenda-time'
import { temSobreposicao } from '@/lib/calcDisponibilidade'
import { OCCUPIED_APPOINTMENT_STATUSES } from '@/lib/agenda-status'
import { duracaoTotalAgendamento } from '@/lib/agenda-duration'

export const dynamic = 'force-dynamic'

/**
 * POST /api/profissional/bloqueio
 * Cadastra um bloqueio de horario na agenda do profissional autenticado.
 * Body: { data: 'YYYY-MM-DD', horaInicio: 'HH:mm', duracaoMinutos?: number, motivo?: string }
 */
export async function POST(request: Request) {
  try {
    const profissionalId = getProfissionalId(request)
    const salonId = getSalonId(request)

    if (!profissionalId || !salonId) {
      return NextResponse.json({ erro: 'Nao autenticado ou acesso negado' }, { status: 401 })
    }

    const profissional = await db.profissional.findFirst({ where: { id: profissionalId, salonId, ativo: true } })
    if (!profissional) return NextResponse.json({ erro: 'Profissional nao encontrado' }, { status: 404 })

    const { data, horaInicio, duracaoMinutos = 60, motivo = 'Bloqueio de Horario' } = await request.json()
    const duracao = Number(duracaoMinutos)

    if (!data || !horaInicio) {
      return NextResponse.json({ erro: 'Data e horaInicio sao obrigatorios' }, { status: 400 })
    }
    if (!Number.isInteger(duracao) || duracao <= 0 || duracao > 24 * 60) {
      return NextResponse.json({ erro: 'duracaoMinutos deve ser um inteiro entre 1 e 1440' }, { status: 400 })
    }

    const dataHoraIso = `${data}T${horaInicio}:00`
    const dtAgendamento = parseLocalDateTime(dataHoraIso)

    // Busca primeiro servico do salao para associar obrigatoriamente pela FK
    const servico = await db.servico.findFirst({
      where: { salonId, ativo: true },
    })

    if (!servico) {
      return NextResponse.json({ erro: 'Nenhum servico cadastrado no salao para criar bloqueio' }, { status: 400 })
    }

    const dataInicio = parseLocalDateOnly(data)
    const dataFim = new Date(dataInicio.getTime() + 24 * 60 * 60 * 1000)
    const agendamentosDoDia = await db.agendamento.findMany({
      where: {
        salonId,
        profissionalId,
        dataHora: { gte: dataInicio, lt: dataFim },
        status: { in: OCCUPIED_APPOINTMENT_STATUSES },
      },
      include: {
        servico: { select: { duracaoMinutos: true } },
        adicionais: { include: { adicional: { select: { duracaoMinutos: true } } } },
      },
    })
    const inicioBloqueio = minutosDoDia(dtAgendamento)
    const fimBloqueio = inicioBloqueio + duracao
    const conflito = agendamentosDoDia.find((existente) => {
      const inicioExistente = minutosDoDia(existente.dataHora)
      return temSobreposicao(inicioBloqueio, fimBloqueio, inicioExistente, inicioExistente + duracaoTotalAgendamento(existente))
    })
    if (conflito) {
      return NextResponse.json({ erro: 'Horario indisponivel para bloqueio' }, { status: 409 })
    }

    // Busca ou cria cliente "Bloqueio de Horario" para representar o bloqueio
    let clienteBloqueio = await db.cliente.findFirst({
      where: { salonId, nome: 'Bloqueio de Horario' },
    })

    if (!clienteBloqueio) {
      clienteBloqueio = await db.cliente.create({
        data: {
          salonId,
          nome: 'Bloqueio de Horario',
          telefone: '00000000000',
          ativo: true,
        },
      })
    }

    const agendamento = await db.agendamento.create({
      data: {
        salonId,
        profissionalId,
        clienteId: clienteBloqueio.id,
        servicoId: servico.id,
        dataHora: dtAgendamento,
        status: 'bloqueado',
        duracaoMinutos: duracao,
        observacoes: String(motivo).trim() || 'Bloqueio de Horario',
      },
    })

    return NextResponse.json({
      ok: true,
      bloqueio: {
        id: agendamento.id,
        horario: horaInicio,
        data,
        motivo,
        status: 'bloqueado',
      },
    }, { status: 201 })
  } catch (error) {
    console.error('Erro ao cadastrar bloqueio:', error)
    return NextResponse.json({ erro: 'Erro interno ao cadastrar bloqueio' }, { status: 500 })
  }
}
