import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { verifyToken, hashPassword, signToken, SESSION_COOKIE } from '@/lib/auth'

export const dynamic = 'force-dynamic'

/**
 * GET /api/auth/aceitar-convite?token=...
 * Valida o token de convite e retorna os dados para a tela de primeiro acesso.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const token = searchParams.get('token')

    if (!token) {
      return NextResponse.json({ erro: 'Token de convite obrigatorio' }, { status: 400 })
    }

    const payload = await verifyToken(token)
    if (!payload || !payload.profissionalId || !payload.salonId || !payload.email) {
      return NextResponse.json({ erro: 'Token invalido ou expirado' }, { status: 400 })
    }

    const profissional = await db.profissional.findUnique({
      where: { id: payload.profissionalId, salonId: payload.salonId },
    })

    const salon = await db.salon.findUnique({
      where: { id: payload.salonId },
      select: { id: true, nome: true, slug: true },
    })

    if (!profissional || !salon) {
      return NextResponse.json({ erro: 'Dados do convite nao encontrados' }, { status: 404 })
    }

    const acessoExistente = await db.usuario.findFirst({
      where: { profissionalId: payload.profissionalId, salonId: payload.salonId },
    })
    if (acessoExistente) {
      return NextResponse.json({ erro: 'Este convite ja foi utilizado' }, { status: 400 })
    }

    return NextResponse.json({
      ok: true,
      email: payload.email,
      profissionalId: payload.profissionalId,
      profissionalNome: profissional.nome,
      salonNome: salon.nome,
    })
  } catch (error) {
    console.error('Erro ao validar convite:', error)
    return NextResponse.json({ erro: 'Erro interno ao validar convite' }, { status: 500 })
  }
}

/**
 * POST /api/auth/aceitar-convite
 * Body: { token: string, senha: string }
 * Define a senha inicial do profissional e conclui o onboarding.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { token, senha } = body

    if (!token || !senha) {
      return NextResponse.json({ erro: 'Token e senha sao obrigatorios' }, { status: 400 })
    }

    if (senha.length < 6) {
      return NextResponse.json({ erro: 'Senha deve ter pelo menos 6 caracteres' }, { status: 400 })
    }

    const payload = await verifyToken(token)
    if (!payload || !payload.profissionalId || !payload.salonId || !payload.email) {
      return NextResponse.json({ erro: 'Token invalido ou expirado' }, { status: 400 })
    }

    const profissional = await db.profissional.findUnique({
      where: { id: payload.profissionalId, salonId: payload.salonId },
    })

    if (!profissional) {
      return NextResponse.json({ erro: 'Profissional nao encontrado' }, { status: 404 })
    }

    const emailExiste = await db.usuario.findUnique({ where: { email: payload.email } })
    if (emailExiste) {
      return NextResponse.json({ erro: 'Email ja cadastrado' }, { status: 409 })
    }

    const acessoExistente = await db.usuario.findFirst({
      where: { profissionalId: payload.profissionalId, salonId: payload.salonId },
    })
    if (acessoExistente) {
      return NextResponse.json({ erro: 'Este profissional ja tem acesso ao sistema' }, { status: 409 })
    }

    const senhaHash = await hashPassword(senha)

    const usuario = await db.usuario.create({
      data: {
        email: payload.email,
        nome: profissional.nome,
        senha: senhaHash,
        salonId: payload.salonId,
        profissionalId: payload.profissionalId,
      },
    })

    const sessionToken = await signToken({
      userId: usuario.id,
      salonId: usuario.salonId,
      email: usuario.email,
      role: 'profissional',
      profissionalId: usuario.profissionalId,
    })

    const response = NextResponse.json({
      ok: true,
      redirect: '/profissional',
      usuario: {
        id: usuario.id,
        email: usuario.email,
        nome: usuario.nome,
        role: 'profissional',
      },
    }, { status: 201 })

    response.cookies.set(SESSION_COOKIE, sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60,
    })

    return response
  } catch (error) {
    console.error('Erro ao aceitar convite:', error)
    return NextResponse.json({ erro: 'Erro interno ao aceitar convite' }, { status: 500 })
  }
}
