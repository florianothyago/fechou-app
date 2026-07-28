import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getUserId, getSalonId, signToken } from '@/lib/auth'

export const dynamic = 'force-dynamic'

/**
 * POST /api/profissionais/convite
 * Gera um token de convite de primeiro acesso para o profissional.
 * Apenas gestores podem criar convite.
 * Body: { profissionalId: string, email: string }
 */
export async function POST(request: Request) {
  try {
    const userId = getUserId(request)
    const salonId = getSalonId(request)

    if (!userId || !salonId) {
      return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })
    }

    const chamador = await db.usuario.findUnique({
      where: { id: userId },
      select: { profissionalId: true },
    })
    if (chamador?.profissionalId) {
      return NextResponse.json({ erro: 'Apenas gestores podem gerar convites' }, { status: 403 })
    }

    const { profissionalId, email } = await request.json()

    if (!profissionalId || !email) {
      return NextResponse.json({ erro: 'profissionalId e email sao obrigatorios' }, { status: 400 })
    }

    const profissional = await db.profissional.findFirst({
      where: { id: profissionalId, salonId, ativo: true },
    })
    if (!profissional) {
      return NextResponse.json({ erro: 'Profissional nao encontrado' }, { status: 404 })
    }

    const emailExiste = await db.usuario.findUnique({ where: { email } })
    if (emailExiste) {
      return NextResponse.json({ erro: 'Email ja cadastrado' }, { status: 409 })
    }

    const acessoExistente = await db.usuario.findFirst({
      where: { profissionalId, salonId },
    })
    if (acessoExistente) {
      return NextResponse.json({ erro: 'Este profissional ja tem acesso ao sistema' }, { status: 409 })
    }

    const token = await signToken({
      userId: 'convite',
      salonId,
      email,
      role: 'profissional',
      profissionalId,
    })

    return NextResponse.json({
      ok: true,
      token,
      conviteUrl: `/aceitar-convite?token=${token}`,
      email,
      profissionalId,
    }, { status: 201 })
  } catch (error) {
    console.error('Erro ao gerar convite:', error)
    return NextResponse.json({ erro: 'Erro interno ao gerar convite' }, { status: 500 })
  }
}
