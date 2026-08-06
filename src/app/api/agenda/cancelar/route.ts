import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId, getProfissionalId, getUserRole } from '@/lib/auth'

export const dynamic = 'force-dynamic'

/**
 * PUT /api/agenda/cancelar
 * Body: { agendamentoId: string }
 * Cancela um agendamento (muda status para 'cancelado')
 */
export async function PUT(request: Request) {
  try {
    const salonId = getSalonId(request)
    if (!salonId) return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })
    const body = await request.json()
    const { agendamentoId } = body

    if (!agendamentoId) {
      return NextResponse.json({ erro: 'agendamentoId obrigatorio' }, { status: 400 })
    }

    const agendamento = await db.agendamento.findFirst({
      where: { id: agendamentoId, salonId },
    })

    if (!agendamento) {
      return NextResponse.json({ erro: 'Agendamento nao encontrado' }, { status: 404 })
    }

    const userRole = getUserRole(request)
    const requesterProfissionalId = getProfissionalId(request)
    if (userRole === 'profissional' && agendamento.profissionalId !== requesterProfissionalId) {
      return NextResponse.json({ erro: 'Acesso negado: profissional so pode cancelar agendamento proprio' }, { status: 403 })
    }

    if (agendamento.status !== 'agendado') {
      return NextResponse.json(
        { erro: `So e possivel cancelar agendamentos com status 'agendado'. Atual: ${agendamento.status}` },
        { status: 400 }
      )
    }

    const updated = await db.agendamento.updateMany({
      where: { id: agendamentoId, salonId, status: 'agendado' },
      data: { status: 'cancelado' },
    })

    if (updated.count === 0) {
      return NextResponse.json({ erro: 'Agendamento nao esta mais agendado' }, { status: 400 })
    }

    return NextResponse.json({ ok: true, status: 'cancelado' })
  } catch (error) {
    console.error('Erro ao cancelar agendamento:', error)
    return NextResponse.json({ erro: 'Erro interno' }, { status: 500 })
  }
}
