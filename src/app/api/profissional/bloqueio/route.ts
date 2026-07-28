import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getProfissionalId, getSalonId } from '@/lib/auth'
import { parseLocalDateTime } from '@/lib/agenda-time'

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

    const { data, horaInicio, duracaoMinutos = 60, motivo = 'Bloqueio de Horario' } = await request.json()

    if (!data || !horaInicio) {
      return NextResponse.json({ erro: 'Data e horaInicio sao obrigatorios' }, { status: 400 })
    }

    const dataHoraIso = `${data}T${horaInicio}:00`
    const dtAgendamento = parseLocalDateTime(dataHoraIso)

    // Busca ou cria cliente "Bloqueio de Horario" para representar o bloqueio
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

    // Busca primeiro servico do salao para associar obrigatoriamente pela FK
    const servico = await db.servico.findFirst({
      where: { salonId, ativo: true },
    })

    if (!servico) {
      return NextResponse.json({ erro: 'Nenhum servico cadastrado no salao para criar bloqueio' }, { status: 400 })
    }

    const agendamento = await db.agendamento.create({
      data: {
        salonId,
        profissionalId,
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
