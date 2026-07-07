import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const salonId = getSalonId(request)
  const [profissionais, servicos, reguas] = await Promise.all([
    db.profissional.count({ where: { salonId, ativo: true } }),
    db.servico.count({ where: { salonId, ativo: true } }),
    db.reguaComissao.count({ where: { servico: { salonId } } }),
  ])
  return NextResponse.json({ completo: profissionais > 0 && servicos > 0 && reguas > 0, profissionais, servicos, reguas })
}
