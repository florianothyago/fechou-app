import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { verifyPassword, signToken } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const { email, senha } = await request.json()
    if (!email || !senha) {
      return NextResponse.json({ erro: 'Email e senha obrigatorios' }, { status: 400 })
    }

    const usuario = await db.usuario.findUnique({
      where: { email },
      select: { id: true, nome: true, email: true, senha: true, salonId: true, profissionalId: true },
    })
    if (!usuario) {
      return NextResponse.json({ erro: 'Email ou senha incorretos' }, { status: 401 })
    }

    const senhaValida = await verifyPassword(senha, usuario.senha)
    if (!senhaValida) {
      return NextResponse.json({ erro: 'Email ou senha incorretos' }, { status: 401 })
    }

    const token = await signToken({
      userId: usuario.id,
      salonId: usuario.salonId,
      email: usuario.email,
      role: usuario.profissionalId ? 'profissional' : 'gestor',
      profissionalId: usuario.profissionalId,
    })

    const response = NextResponse.json({
      ok: true,
      nome: usuario.nome,
      papel: usuario.profissionalId ? 'profissional' : 'gestor',
    })
    response.cookies.set('fechou-session', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    })

    return response
  } catch (error) {
    console.error('Erro ao fazer login:', error)
    return NextResponse.json({ erro: 'Erro interno' }, { status: 500 })
  }
}
