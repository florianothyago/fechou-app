import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'

export const dynamic = 'force-dynamic'

// GET - Retorna config do salão
export async function GET(request: Request) {
  const salonId = getSalonId(request)
  const salon = await db.salon.findUnique({ where: { id: salonId } })
  if (!salon) return NextResponse.json({ erro: 'Salao nao encontrado' }, { status: 404 })

  return NextResponse.json({
    id: salon.id,
    nome: salon.nome,
    slug: salon.slug,
    tema: salon.tema,
    horaAbertura: salon.horaAbertura,
    horaFechamento: salon.horaFechamento,
  })
}

// PUT - Atualiza config do salão
export async function PUT(request: Request) {
    const salonId = getSalonId(request)
    if (!salonId) return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })
  try {
    const body = await request.json()
    const { nome, slug, horaAbertura, horaFechamento } = body

    const salon = await db.salon.findUnique({ where: { id: salonId } })
    if (!salon) {
      return NextResponse.json({ erro: 'Salao nao encontrado' }, { status: 404 })
    }

    const data: Record<string, unknown> = {}
    if (nome !== undefined) {
      if (!nome.trim()) return NextResponse.json({ erro: 'nome nao pode ser vazio' }, { status: 400 })
      data.nome = nome.trim()
    }
    if (slug !== undefined) {
      const slugStr = String(slug).toLowerCase().trim()
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slugStr)) {
        return NextResponse.json({ erro: 'slug invalido (use letras minusculas, numeros e hifens)' }, { status: 400 })
      }
      // Verifica unicidade
      const existente = await db.salon.findFirst({ where: { slug: slugStr, id: { not: salon.id } } })
      if (existente) return NextResponse.json({ erro: 'slug ja em uso' }, { status: 409 })
      data.slug = slugStr
    }
    if (horaAbertura !== undefined) {
      const ab = Number(horaAbertura)
      if (ab < 0 || ab > 1440) return NextResponse.json({ erro: 'horaAbertura invalida (0-1440)' }, { status: 400 })
      data.horaAbertura = ab
    }
    if (horaFechamento !== undefined) {
      const fc = Number(horaFechamento)
      if (fc < 0 || fc > 1440) return NextResponse.json({ erro: 'horaFechamento invalida (0-1440)' }, { status: 400 })
      data.horaFechamento = fc
    }

    // Valida fechamento > abertura
    const abFinal = data.horaAbertura ?? salon.horaAbertura
    const fcFinal = data.horaFechamento ?? salon.horaFechamento
    if (fcFinal <= abFinal) {
      return NextResponse.json({ erro: 'horaFechamento deve ser maior que horaAbertura' }, { status: 400 })
    }

    const atualizado = await db.salon.update({
      where: { id: salon.id },
      data,
    })

    return NextResponse.json({
      id: atualizado.id,
      nome: atualizado.nome,
      slug: atualizado.slug,
      tema: atualizado.tema,
      horaAbertura: atualizado.horaAbertura,
      horaFechamento: atualizado.horaFechamento,
    })
  } catch (error) {
    console.error('Erro ao atualizar configuracoes:', error)
    return NextResponse.json({ erro: 'Erro interno' }, { status: 500 })
  }
}