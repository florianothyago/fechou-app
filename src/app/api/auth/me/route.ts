import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getUserId, getSalonId } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const userId = getUserId(request)
  const salonId = getSalonId(request)

  if (!userId || !salonId) {
    return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })
  }

  const usuario = await db.usuario.findUnique({
    where: { id: userId, salonId },
    include: {
      profissional: {
        select: {
          id: true,
          nome: true,
          tipoVinculo: true,
          geraFinanceiro: true,
          aluguelMensal: true,
          ativo: true,
        },
      },
    },
  })

  if (!usuario) {
    return NextResponse.json({ erro: 'Usuario nao encontrado' }, { status: 404 })
  }

  const salao = await db.salon.findUnique({
    where: { id: salonId },
    select: { nome: true, slug: true },
  })

  const isProfissional = !!usuario.profissionalId

  return NextResponse.json({
    id: usuario.id,
    nome: usuario.nome,
    email: usuario.email,
    papel: isProfissional ? 'profissional' : 'gestor',
    profissionalId: usuario.profissionalId || null,
    profissional: isProfissional ? usuario.profissional : null,
    salao,
  })
}