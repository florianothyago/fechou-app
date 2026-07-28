import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'

export const dynamic = 'force-dynamic'

// GET - Listar todas as reguas (servicos e adicionais)
export async function GET(request: Request) {
  const salonId = getSalonId(request)
  const [reguasServico, reguasAdicional] = await Promise.all([
    db.reguaComissao.findMany({
      where: { servico: { salonId } },
      include: { servico: { select: { id: true, nome: true } } },
      orderBy: { nome: 'asc' },
    }),
    db.reguaComissaoAdicional.findMany({
      where: { adicional: { salonId } },
      include: { adicional: { select: { id: true, nome: true } } },
      orderBy: { nome: 'asc' },
    }),
  ])

  return NextResponse.json({
    servicos: reguasServico.map(r => ({
      id: r.id,
      nome: r.nome,
      tipo: 'servico',
      tipoId: r.servicoId,
      tipoNome: r.servico.nome,
      percentualA: r.percentualA,
      percentualB: r.percentualB,
      percentualC: r.percentualC,
    })),
    adicionais: reguasAdicional.map(r => ({
      id: r.id,
      nome: r.nome,
      tipo: 'adicional',
      tipoId: r.adicionalId,
      tipoNome: r.adicional.nome,
      percentualA: r.percentualA,
      percentualB: r.percentualB,
      percentualC: r.percentualC,
    })),
  })
}

// POST - Criar regua
export async function POST(request: Request) {
  try {
    const salonId = getSalonId(request)
    if (!salonId) return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })
    const body = await request.json()
    const { tipo, tipoId, nome, percentualA, percentualB, percentualC } = body
    if (!tipo || !tipoId || !nome || percentualA === undefined || percentualB === undefined || percentualC === undefined) {
      return NextResponse.json({ erro: 'tipo, tipoId, nome e os 3 percentuais sao obrigatorios' }, { status: 400 })
    }
    if (percentualA + percentualB + percentualC !== 100) {
      return NextResponse.json({ erro: 'A soma dos percentuais deve ser 100%' }, { status: 400 })
    }

    if (tipo === 'servico') {
      const servico = await db.servico.findFirst({ where: { id: tipoId, salonId } })
      if (!servico) return NextResponse.json({ erro: 'Servico nao encontrado' }, { status: 404 })

      const regua = await db.reguaComissao.create({
        data: {
          servicoId: tipoId,
          nome,
          percentualA: Number(percentualA),
          percentualB: Number(percentualB),
          percentualC: Number(percentualC),
        },
      })
      return NextResponse.json({
        id: regua.id, nome: regua.nome, tipo: 'servico', tipoNome: servico.nome,
        percentualA: regua.percentualA, percentualB: regua.percentualB, percentualC: regua.percentualC,
      }, { status: 201 })
    } else if (tipo === 'adicional') {
      const adicional = await db.adicional.findFirst({ where: { id: tipoId, salonId } })
      if (!adicional) return NextResponse.json({ erro: 'Adicional nao encontrado' }, { status: 404 })

      const regua = await db.reguaComissaoAdicional.create({
        data: {
          adicionalId: tipoId,
          nome,
          percentualA: Number(percentualA),
          percentualB: Number(percentualB),
          percentualC: Number(percentualC),
        },
      })
      return NextResponse.json({
        id: regua.id, nome: regua.nome, tipo: 'adicional', tipoNome: adicional.nome,
        percentualA: regua.percentualA, percentualB: regua.percentualB, percentualC: regua.percentualC,
      }, { status: 201 })
    } else {
      return NextResponse.json({ erro: 'tipo invalido (servico ou adicional)' }, { status: 400 })
    }
  } catch (error) {
    return NextResponse.json({ erro: 'Erro ao criar regua' }, { status: 500 })
  }
}

// PUT - Atualizar regua
export async function PUT(request: Request) {
  try {
    const salonId = getSalonId(request)
    if (!salonId) return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })

    const body = await request.json()
    const { id, tipo, nome, percentualA, percentualB, percentualC } = body
    if (!id || !tipo) return NextResponse.json({ erro: 'id e tipo sao obrigatorios' }, { status: 400 })

    if (percentualA !== undefined || percentualB !== undefined || percentualC !== undefined) {
      const a = percentualA ?? 0
      const b = percentualB ?? 0
      const c = percentualC ?? 0
      if (a + b + c !== 100) {
        return NextResponse.json({ erro: 'A soma dos percentuais deve ser 100%' }, { status: 400 })
      }
    }

    const data: Record<string, unknown> = {}
    if (nome !== undefined) data.nome = nome
    if (percentualA !== undefined) data.percentualA = Number(percentualA)
    if (percentualB !== undefined) data.percentualB = Number(percentualB)
    if (percentualC !== undefined) data.percentualC = Number(percentualC)

    if (tipo === 'servico') {
      const existing = await db.reguaComissao.findFirst({
        where: { id, servico: { salonId } },
      })
      if (!existing) return NextResponse.json({ erro: 'Regua nao encontrada' }, { status: 404 })

      const regua = await db.reguaComissao.update({ where: { id }, data })
      return NextResponse.json({ id: regua.id, nome: regua.nome, tipo: 'servico', percentualA: regua.percentualA, percentualB: regua.percentualB, percentualC: regua.percentualC })
    } else if (tipo === 'adicional') {
      const existing = await db.reguaComissaoAdicional.findFirst({
        where: { id, adicional: { salonId } },
      })
      if (!existing) return NextResponse.json({ erro: 'Regua nao encontrada' }, { status: 404 })

      const regua = await db.reguaComissaoAdicional.update({ where: { id }, data })
      return NextResponse.json({ id: regua.id, nome: regua.nome, tipo: 'adicional', percentualA: regua.percentualA, percentualB: regua.percentualB, percentualC: regua.percentualC })
    } else {
      return NextResponse.json({ erro: 'tipo invalido' }, { status: 400 })
    }
  } catch (error) {
    return NextResponse.json({ erro: 'Erro ao atualizar regua' }, { status: 500 })
  }
}

// DELETE - Remover regua (hard delete - cascade)
export async function DELETE(request: Request) {
  try {
    const salonId = getSalonId(request)
    if (!salonId) return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    const tipo = searchParams.get('tipo')
    if (!id || !tipo) return NextResponse.json({ erro: 'id e tipo sao obrigatorios' }, { status: 400 })

    if (tipo === 'servico') {
      const existing = await db.reguaComissao.findFirst({
        where: { id, servico: { salonId } },
      })
      if (!existing) return NextResponse.json({ erro: 'Regua nao encontrada' }, { status: 404 })

      await db.reguaComissao.delete({ where: { id } })
    } else if (tipo === 'adicional') {
      const existing = await db.reguaComissaoAdicional.findFirst({
        where: { id, adicional: { salonId } },
      })
      if (!existing) return NextResponse.json({ erro: 'Regua nao encontrada' }, { status: 404 })

      await db.reguaComissaoAdicional.delete({ where: { id } })
    } else {
      return NextResponse.json({ erro: 'tipo invalido' }, { status: 400 })
    }
    return NextResponse.json({ ok: true })
  } catch (error) {
    return NextResponse.json({ erro: 'Erro ao remover regua' }, { status: 500 })
  }
}
