import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { hashPassword, signToken, getUserId, getSalonId } from '@/lib/auth'

export const dynamic = 'force-dynamic'

/**
 * POST /api/profissionais/criar-acesso
 * Cria um login (Usuario) para um profissional existente.
 * Apenas gestores podem chamar esta API.
 */
export async function POST(request: Request) {
  try {
    const userId = getUserId(request)
    const salonId = getSalonId(request)

    if (!userId || !salonId) {
      return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })
    }

    // Verifica se o chamador e gestor (nao tem profissionalId)
    const chamador = await db.usuario.findUnique({
      where: { id: userId },
      select: { profissionalId: true },
    })
    if (chamador?.profissionalId) {
      return NextResponse.json({ erro: 'Apenas gestores podem criar acessos' }, { status: 403 })
    }

    const { profissionalId, email, senha } = await request.json()

    if (!profissionalId || !email) {
      return NextResponse.json({ erro: 'Profissional, email e senha obrigatorios' }, { status: 400 })
    }

    if (!senha) {
      const profissional = await db.profissional.findUnique({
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
      })
    }

    if (senha.length < 6) {
      return NextResponse.json({ erro: 'Senha deve ter pelo menos 6 caracteres' }, { status: 400 })
    }

    // Verifica se o profissional existe e pertence ao salao
    const profissional = await db.profissional.findUnique({
      where: { id: profissionalId, salonId, ativo: true },
    })
    if (!profissional) {
      return NextResponse.json({ erro: 'Profissional nao encontrado' }, { status: 404 })
    }

    // Verifica se email ja esta em uso
    const emailExiste = await db.usuario.findUnique({ where: { email } })
    if (emailExiste) {
      return NextResponse.json({ erro: 'Email ja cadastrado' }, { status: 409 })
    }

    // Verifica se profissional ja tem acesso
    const acessoExistente = await db.usuario.findFirst({
      where: { profissionalId, salonId },
    })
    if (acessoExistente) {
      return NextResponse.json({ erro: 'Este profissional ja tem acesso ao sistema' }, { status: 409 })
    }

    const senhaHash = await hashPassword(senha)

    const usuario = await db.usuario.create({
      data: {
        email,
        nome: profissional.nome,
        senha: senhaHash,
        salonId,
        profissionalId,
      },
    })

    return NextResponse.json({
      ok: true,
      id: usuario.id,
      email: usuario.email,
      nome: usuario.nome,
    })
  } catch (error) {
    console.error('Erro ao criar acesso:', error)
    return NextResponse.json({ erro: 'Erro interno' }, { status: 500 })
  }
}