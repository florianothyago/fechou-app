import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { hashPassword, signToken } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const { nome, email, senha, nomeSalao, slug } = await request.json()

    if (!nome || !email || !senha || !nomeSalao || !slug) {
      return NextResponse.json({ erro: 'Todos os campos sao obrigatorios' }, { status: 400 })
    }
    if (senha.length < 6) {
      return NextResponse.json({ erro: 'Senha deve ter pelo menos 6 caracteres' }, { status: 400 })
    }
    if (!/^[a-z0-9-]+$/.test(slug)) {
      return NextResponse.json({ erro: 'Slug invalido (use apenas letras minusculas, numeros e hifen)' }, { status: 400 })
    }

    // Verifica se email ja existe
    const emailExiste = await db.usuario.findUnique({ where: { email } })
    if (emailExiste) {
      return NextResponse.json({ erro: 'Email ja cadastrado' }, { status: 409 })
    }

    // Verifica se slug ja existe
    const slugExiste = await db.salon.findUnique({ where: { slug } })
    if (slugExiste) {
      return NextResponse.json({ erro: 'Link ja esta em uso, escolha outro' }, { status: 409 })
    }

    const senhaHash = await hashPassword(senha)

    // Cria salao + usuario em transacao
    const resultado = await db.$transaction(async (tx) => {
      const salao = await tx.salon.create({
        data: { nome: nomeSalao, slug },
      })

      const usuario = await tx.usuario.create({
        data: {
          email,
          nome,
          senha: senhaHash,
          salonId: salao.id,
        },
      })

      return { salao, usuario }
    })

    const token = await signToken({
      userId: resultado.usuario.id,
      salonId: resultado.salao.id,
      email: resultado.usuario.email,
      role: 'gestor',
    })

    const response = NextResponse.json({ ok: true, nome: resultado.usuario.nome, slug: resultado.salao.slug })
    response.cookies.set('fechou-session', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    })

    return response
  } catch (error) {
    console.error('Erro ao registrar:', error)
    return NextResponse.json({ erro: 'Erro interno' }, { status: 500 })
  }
}
