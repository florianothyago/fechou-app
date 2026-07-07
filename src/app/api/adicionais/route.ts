import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'

export const dynamic = 'force-dynamic'

// GET - Listar adicionais ativos
export async function GET(request: Request) {
  const salonId = getSalonId(request)
  const adicionais = await db.adicional.findMany({
    where: { ativo: true, salonId },
    include: { reguas: { orderBy: { nome: 'asc' } } },
    orderBy: { nome: 'asc' },
  })
  return NextResponse.json(adicionais.map(a => ({
    id: a.id,
    nome: a.nome,
    preco: a.preco,
    duracaoMinutos: a.duracaoMinutos,
    modoComissao: a.modoComissao,
    valorFixo: a.valorFixo,
    reguas: a.reguas.map(r => ({
      id: r.id,
      nome: r.nome,
      percentualA: r.percentualA,
      percentualB: r.percentualB,
      percentualC: r.percentualC,
    })),
  })))
}

// POST - Criar adicional
export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { nome, preco, duracaoMinutos, modoComissao, valorFixo } = body
    if (!nome || preco === undefined) {
      return NextResponse.json({ erro: 'nome e preco sao obrigatorios' }, { status: 400 })
    }
    if (!['herda', 'fixo', 'proprio'].includes(modoComissao)) {
      return NextResponse.json({ erro: 'modoComissao invalido (herda, fixo ou proprio)' }, { status: 400 })
    }
    const salonId = getSalonId(request)
    if (!salonId) return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })

    const adicional = await db.adicional.create({
      data: {
        salonId,
        nome,
        preco: Number(preco),
        duracaoMinutos: Number(duracaoMinutos) || 0,
        modoComissao: modoComissao || 'herda',
        valorFixo: Number(valorFixo) || 0,
        ativo: true,
      },
      include: { reguas: true },
    })
    return NextResponse.json({
      id: adicional.id,
      nome: adicional.nome,
      preco: adicional.preco,
      duracaoMinutos: adicional.duracaoMinutos,
      modoComissao: adicional.modoComissao,
      valorFixo: adicional.valorFixo,
    }, { status: 201 })
  } catch (error) {
    return NextResponse.json({ erro: 'Erro ao criar adicional' }, { status: 500 })
  }
}

// PUT - Atualizar adicional
export async function PUT(request: Request) {
  try {
    const body = await request.json()
    const { id, nome, preco, duracaoMinutos, modoComissao, valorFixo } = body
    if (!id) return NextResponse.json({ erro: 'id obrigatorio' }, { status: 400 })

    const salonId = getSalonId(request)
    if (!salonId) return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })

    const data: Record<string, unknown> = {}
    if (nome !== undefined) data.nome = nome
    if (preco !== undefined) data.preco = Number(preco)
    if (duracaoMinutos !== undefined) data.duracaoMinutos = Number(duracaoMinutos)
    if (modoComissao !== undefined) {
      if (!['herda', 'fixo', 'proprio'].includes(modoComissao)) {
        return NextResponse.json({ erro: 'modoComissao invalido' }, { status: 400 })
      }
      data.modoComissao = modoComissao
    }
    if (valorFixo !== undefined) data.valorFixo = Number(valorFixo)

    const existing = await db.adicional.findFirst({ where: { id, salonId } })
    if (!existing) return NextResponse.json({ erro: 'Adicional nao encontrado' }, { status: 404 })
    const adicional = await db.adicional.update({ where: { id }, data })
    return NextResponse.json({
      id: adicional.id,
      nome: adicional.nome,
      preco: adicional.preco,
      duracaoMinutos: adicional.duracaoMinutos,
      modoComissao: adicional.modoComissao,
      valorFixo: adicional.valorFixo,
    })
  } catch (error) {
    return NextResponse.json({ erro: 'Erro ao atualizar adicional' }, { status: 500 })
  }
}

// DELETE - Desativar adicional (soft delete)
export async function DELETE(request: Request) {
  try {
    const salonId = getSalonId(request)
    if (!salonId) return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    if (!id) return NextResponse.json({ erro: 'id obrigatorio' }, { status: 400 })

    const existing = await db.adicional.findFirst({ where: { id, salonId } })
    if (!existing) return NextResponse.json({ erro: 'Adicional nao encontrado' }, { status: 404 })

    await db.adicional.update({ where: { id }, data: { ativo: false } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    return NextResponse.json({ erro: 'Erro ao desativar adicional' }, { status: 500 })
  }
}