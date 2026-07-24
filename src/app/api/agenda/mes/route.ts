import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'
import { formatDataAgendamento, parseLocalDateOnly } from '@/lib/agenda-time'

export const dynamic = 'force-dynamic'

/**
 * GET /api/agenda/mes?inicio=YYYY-MM-DD&fim=YYYY-MM-DD
 * Retorna array de dias (números) que têm agendamentos no período
 */
export async function GET(request: Request) {
  const salonId = getSalonId(request)
  const { searchParams } = new URL(request.url)
  const inicioStr = searchParams.get('inicio')
  const fimStr = searchParams.get('fim')
  if (!inicioStr || !fimStr) return NextResponse.json({ erro: 'inicio e fim obrigatorios' }, { status: 400 })

  const inicio = parseLocalDateOnly(inicioStr)
  const fimInicio = parseLocalDateOnly(fimStr)
  const fim = new Date(fimInicio.getTime() + 24 * 60 * 60 * 1000)
  const mesConsultado = inicioStr.slice(5, 7)

  const agendamentos = await db.agendamento.findMany({
    where: { salonId, dataHora: { gte: inicio, lt: fim } },
    select: { dataHora: true },
  })

  const dias = new Set<number>()
  for (const a of agendamentos) {
    const data = formatDataAgendamento(new Date(a.dataHora))
    if (data.slice(5, 7) === mesConsultado) {
      dias.add(Number(data.slice(8, 10)))
    }
  }

  return NextResponse.json({ dias: Array.from(dias).sort((a, b) => a - b) })
}
