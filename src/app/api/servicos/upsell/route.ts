import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'

export const dynamic = 'force-dynamic'

// POST - Vincular adicional como upsell de um servico
// Body: { servicoId, adicionalId } ou { servicoId, nome, preco, duracaoMinutos, modoComissao, valorFixo } (cria novo adicional + vincula)
export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { servicoId, adicionalId, nome, preco, duracaoMinutos, modoComissao, valorFixo } = body

    if (!servicoId) return NextResponse.json({ erro: 'servicoId obrigatorio' }, { status: 400 })

    const salonId = getSalonId(request)
    if (!salonId) return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })

    const servico = await db.servico.findFirst({ where: { id: servicoId, salonId } })
    if (!servico) return NextResponse.json({ erro: 'Servico nao encontrado' }, { status: 404 })

    // Se passou adicionalId, vincula existente
    if (adicionalId) {
      const existe = await db.servicoAdicional.findUnique({
        where: { servicoId_adicionalId: { servicoId, adicionalId } },
      })
      if (existe) return NextResponse.json({ erro: 'Upsell ja vinculado a este servico' }, { status: 409 })

      const vinculo = await db.servicoAdicional.create({
        data: { servicoId, adicionalId },
        include: { adicional: true },
      })
      return NextResponse.json({
        id: vinculo.adicional.id,
        nome: vinculo.adicional.nome,
        preco: vinculo.adicional.preco,
        duracaoMinutos: vinculo.adicional.duracaoMinutos,
        modoComissao: vinculo.adicional.modoComissao,
        valorFixo: vinculo.adicional.valorFixo,
      }, { status: 201 })
    }

    // Se passou dados do adicional, cria novo e vincula
    if (!nome || preco === undefined) {
      return NextResponse.json({ erro: 'adicionalId ou (nome + preco) sao obrigatorios' }, { status: 400 })
    }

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
    })

    await db.servicoAdicional.create({
      data: { servicoId, adicionalId: adicional.id },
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
    return NextResponse.json({ erro: 'Erro ao vincular upsell' }, { status: 500 })
  }
}

// DELETE - Desvincular upsell de um servico
// Query: ?servicoId=xxx&adicionalId=xxx
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const servicoId = searchParams.get('servicoId')
    const adicionalId = searchParams.get('adicionalId')
    if (!servicoId || !adicionalId) {
      return NextResponse.json({ erro: 'servicoId e adicionalId obrigatorios' }, { status: 400 })
    }

    const salonId = getSalonId(request)
    if (!salonId) return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })

    const servico = await db.servico.findFirst({ where: { id: servicoId, salonId } })
    if (!servico) return NextResponse.json({ erro: 'Servico nao encontrado' }, { status: 404 })

    await db.servicoAdicional.delete({
      where: { servicoId_adicionalId: { servicoId, adicionalId } },
    })
    return NextResponse.json({ ok: true })
  } catch (error) {
    return NextResponse.json({ erro: 'Erro ao desvincular upsell' }, { status: 500 })
  }
}