import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'

export const dynamic = 'force-dynamic'

// GET - Listar servicos ativos com upsells e reguas
export async function GET(request: Request) {
  const salonId = getSalonId(request)
  const servicos = await db.servico.findMany({
    where: { ativo: true, salonId },
    include: {
      upsells: {
        include: { adicional: true },
        orderBy: { id: 'asc' },
      },
      reguas: { orderBy: { nome: 'asc' } },
    },
    orderBy: { nome: 'asc' },
  })
  return NextResponse.json(servicos.map(s => ({
    id: s.id,
    nome: s.nome,
    precoBase: s.precoBase,
    duracaoMinutos: s.duracaoMinutos,
    upsells: s.upsells
      .filter(u => u.adicional && u.adicional.ativo)
      .map(u => ({
        id: u.adicional.id,
        nome: u.adicional.nome,
        preco: u.adicional.preco,
        duracaoMinutos: u.adicional.duracaoMinutos,
        modoComissao: u.adicional.modoComissao,
        valorFixo: u.adicional.valorFixo,
      })),
    reguas: s.reguas.map(r => ({
      id: r.id,
      nome: r.nome,
      percentualA: r.percentualA,
      percentualB: r.percentualB,
      percentualC: r.percentualC,
    })),
  })))
}

// POST - Criar servico
export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { nome, precoBase, duracaoMinutos } = body
    if (!nome || precoBase === undefined || !duracaoMinutos) {
      return NextResponse.json({ erro: 'nome, precoBase e duracaoMinutos sao obrigatorios' }, { status: 400 })
    }
    const salonId = getSalonId(request)
    if (!salonId) return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })

    const servico = await db.servico.create({
      data: {
        salonId,
        nome,
        precoBase: Number(precoBase),
        duracaoMinutos: Number(duracaoMinutos),
        ativo: true,
      },
    })
    return NextResponse.json({
      id: servico.id,
      nome: servico.nome,
      precoBase: servico.precoBase,
      duracaoMinutos: servico.duracaoMinutos,
    }, { status: 201 })
  } catch (error) {
    return NextResponse.json({ erro: 'Erro ao criar servico' }, { status: 500 })
  }
}

// PUT - Atualizar servico
export async function PUT(request: Request) {
  try {
    const body = await request.json()
    const { id, nome, precoBase, duracaoMinutos } = body
    if (!id) return NextResponse.json({ erro: 'id obrigatorio' }, { status: 400 })

    const salonId = getSalonId(request)
    if (!salonId) return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })

    const data: Record<string, unknown> = {}
    if (nome !== undefined) data.nome = nome
    if (precoBase !== undefined) data.precoBase = Number(precoBase)
    if (duracaoMinutos !== undefined) data.duracaoMinutos = Number(duracaoMinutos)

    const existing = await db.servico.findFirst({ where: { id, salonId } })
    if (!existing) return NextResponse.json({ erro: 'Servico nao encontrado' }, { status: 404 })
    const servico = await db.servico.update({ where: { id }, data })
    return NextResponse.json({
      id: servico.id,
      nome: servico.nome,
      precoBase: servico.precoBase,
      duracaoMinutos: servico.duracaoMinutos,
    })
  } catch (error) {
    return NextResponse.json({ erro: 'Erro ao atualizar servico' }, { status: 500 })
  }
}

// DELETE - Desativar servico (soft delete)
export async function DELETE(request: Request) {
  try {
    const salonId = getSalonId(request)
    if (!salonId) return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    if (!id) return NextResponse.json({ erro: 'id obrigatorio' }, { status: 400 })

    const existing = await db.servico.findFirst({ where: { id, salonId } })
    if (!existing) return NextResponse.json({ erro: 'Servico nao encontrado' }, { status: 404 })

    const pendentes = await db.agendamento.count({
      where: { servicoId: id, salonId, status: 'agendado' },
    })
    if (pendentes > 0) {
      return NextResponse.json({ erro: `Servico tem ${pendentes} agendamento(s) pendente(s)` }, { status: 400 })
    }

    await db.servico.update({ where: { id }, data: { ativo: false } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    return NextResponse.json({ erro: 'Erro ao desativar servico' }, { status: 500 })
  }
}
