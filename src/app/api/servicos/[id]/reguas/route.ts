import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'

export const dynamic = 'force-dynamic'

/**
 * GET /api/servicos/[id]/reguas
 * Retorna as réguas de comissão de um serviço específico
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const salonId = getSalonId(request)

  // Verify service belongs to salon
  const servico = await db.servico.findFirst({ where: { id, salonId } })
  if (!servico) return NextResponse.json({ erro: 'Servico nao encontrado' }, { status: 404 })

  const reguas = await db.reguaComissao.findMany({
    where: { servicoId: id },
    orderBy: { nome: 'asc' },
  })
  return NextResponse.json(reguas.map(r => ({
    id: r.id,
    nome: r.nome,
    percentualA: r.percentualA,
    percentualB: r.percentualB,
    percentualC: r.percentualC,
  })))
}