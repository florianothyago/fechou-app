import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const salonId = getSalonId(request)
  const saldos = await db.saldoProfissional.findMany({
    where: { salonId },
    include: {
      profissional: true,
    },
    orderBy: {
      saldoAPagar: 'desc',
    },
  })

  const itens = saldos.map((s) => ({
    profissionalId: s.profissional.id,
    nome: s.profissional.nome,
    tipoVinculo: s.profissional.tipoVinculo,
    geraFinanceiro: s.profissional.geraFinanceiro,
    saldoAPagar: Math.round(s.saldoAPagar * 100) / 100,
  }))

  // Total geral a pagar
  const totalGeral = itens.reduce((acc, i) => acc + i.saldoAPagar, 0)

  return NextResponse.json({
    profissionais: itens,
    totalGeral: Math.round(totalGeral * 100) / 100,
  })
}