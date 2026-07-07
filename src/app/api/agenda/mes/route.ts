import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'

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

  const [ai, mi, di] = inicioStr.split('-').map(Number)
  const [af, mf, df] = fimStr.split('-').map(Number)
  const inicio = new Date(ai, mi - 1, di, 0, 0, 0, 0)
  const fim = new Date(af, mf - 1, df, 23, 59, 59, 999)

  const agendamentos = await db.agendamento.findMany({
    where: { salonId, dataHora: { gte: inicio, lte: fim } },
    select: { dataHora: true },
  })

  const dias = new Set<number>()
  for (const a of agendamentos) {
    const d = new Date(a.dataHora)
    if (d.getMonth() + 1 === mi) {
      dias.add(d.getDate())
    }
  }

  return NextResponse.json({ dias: Array.from(dias).sort((a, b) => a - b) })
}