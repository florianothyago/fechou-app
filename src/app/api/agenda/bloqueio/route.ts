import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId, getProfissionalId, getUserRole } from '@/lib/auth'
import { parseLocalDateTime } from '@/lib/agenda-time'

export const dynamic = 'force-dynamic'

/**
 * POST /api/agenda/bloqueio
 * Cadastra um bloqueio de horário na agenda.
 * Profissional: apenas para si própria (agendamento.profissionalId === session.profissionalId).
 * Gestor: pode passar profissionalId no body ou usa o id informado.
 */
export async function POST(request: Request) {
  try {
    const salonId = getSalonId(request)
    if (!salonId) return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })

    const userRole = getUserRole(request)
    const headerProfissionalId = getProfissionalId(request)

    const body = await request.json()
    const { data, horaInicio, dataHora, duracaoMinutos = 60, motivo = 'Bloqueio de Horario', profissionalId: bodyProfissionalId } = body

    const targetProfissionalId = userRole === 'profissional' ? headerProfissionalId : (bodyProfissionalId || headerProfissionalId)

    if (!targetProfissionalId) {
      return NextResponse.json({ erro: 'profissionalId obrigatorio' }, { status: 400 })
    }

    const prof = await db.profissional.findFirst({
      where: { id: targetProfissionalId, salonId, ativo: true },
    })

    if (!prof) {
      return NextResponse.json({ erro: 'Profissional nao encontrado' }, { status: 404 })
    }

    let dtAgendamento: Date
    let dataStr = data
    let horaStr = horaInicio

    if (dataHora) {
      dtAgendamento = parseLocalDateTime(dataHora)
      const parts = dataHora.split('T')
      dataStr = dataStr || parts[0]
      horaStr = horaStr || (parts[1] ? parts[1].substring(0, 5) : '00:00')
    } else if (data && horaInicio) {
      dtAgendamento = parseLocalDateTime(`${data}T${horaInicio}:00`)
    } else {
      return NextResponse.json({ erro: 'Data e horario sao obrigatorios' }, { status: 400 })
    }

    let clienteBloqueio = await db.cliente.findFirst({
      where: { salonId, nome: 'Bloqueio de Horario' },
    })

    if (!clienteBloqueio) {
      clienteBloqueio = await db.cliente.create({
        data: {
          salonId,
          nome: motivo ? `Bloqueio (${motivo})` : 'Bloqueio de Horario',
          telefone: '00000000000',
          ativo: true,
        },
      })
    }

    const servico = await db.servico.findFirst({
      where: { salonId, ativo: true },
    })

    if (!servico) {
      return NextResponse.json({ erro: 'Nenhum servico cadastrado no salao' }, { status: 400 })
    }

    const agendamento = await db.agendamento.create({
      data: {
        salonId,
        profissionalId: targetProfissionalId,
        clienteId: clienteBloqueio.id,
        servicoId: servico.id,
        dataHora: dtAgendamento,
        status: 'bloqueado',
      },
    })

    return NextResponse.json({
      ok: true,
      bloqueio: {
        id: agendamento.id,
        profissionalId: targetProfissionalId,
        horario: horaStr,
        data: dataStr,
        motivo,
        status: 'bloqueado',
      },
    }, { status: 201 })
  } catch (error) {
    console.error('Erro ao cadastrar bloqueio:', error)
    return NextResponse.json({ erro: 'Erro interno ao cadastrar bloqueio' }, { status: 500 })
  }
}
