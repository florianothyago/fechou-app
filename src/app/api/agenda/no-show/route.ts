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

    await db.agendamento.update({ where: { id: agendamentoId }, data: { status: 'nao_compareceu' } })
    return NextResponse.json({ ok: true, status: 'nao_compareceu' })
  } catch (error) {
    console.error('Erro ao marcar no-show:', error)
    return NextResponse.json({ erro: 'Erro interno' }, { status: 500 })
  }
}
