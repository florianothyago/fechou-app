import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export async function PUT(request: Request) {
  try {
    const body = await request.json()
    const { agendamentoId } = body
    if (!agendamentoId) return NextResponse.json({ erro: 'agendamentoId obrigatorio' }, { status: 400 })

    const salonId = getSalonId(request)
    const agendamento = await db.agendamento.findFirst({ where: { id: agendamentoId, salonId } })
    if (!agendamento) return NextResponse.json({ erro: 'Agendamento nao encontrado' }, { status: 404 })
    if (agendamento.status !== 'agendado') return NextResponse.json({ erro: `So e possivel marcar como nao compareceu agendamentos com status 'agendado'. Atual: ${agendamento.status}` }, { status: 400 })

    const updated = await db.agendamento.updateMany({
      where: { id: agendamentoId, salonId, status: 'agendado' },
      data: { status: 'nao_compareceu' },
    })
    if (updated.count === 0) {
      return NextResponse.json({ erro: 'Agendamento nao esta mais agendado' }, { status: 400 })
    }
    return NextResponse.json({ ok: true, status: 'nao_compareceu' })
  } catch (error) {
    console.error('Erro ao marcar no-show:', error)
    return NextResponse.json({ erro: 'Erro interno' }, { status: 500 })
  }
}
