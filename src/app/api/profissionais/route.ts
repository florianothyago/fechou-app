import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'

export const dynamic = 'force-dynamic'

// GET - Listar profissionais ativos
export async function GET(request: Request) {
  const salonId = getSalonId(request)
  const profs = await db.profissional.findMany({
    where: { ativo: true, salonId },
    orderBy: { nome: 'asc' },
  })
  return NextResponse.json(profs.map(p => ({
    id: p.id,
    nome: p.nome,
    tipoVinculo: p.tipoVinculo,
    geraFinanceiro: p.geraFinanceiro,
    aluguelMensal: p.aluguelMensal,
  })))
}

// POST - Criar profissional
export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { nome, tipoVinculo, aluguelMensal } = body
    if (!nome || !tipoVinculo) {
      return NextResponse.json({ erro: 'nome e tipoVinculo sao obrigatorios' }, { status: 400 })
    }
    if (!['comissionada', 'sublocada'].includes(tipoVinculo)) {
      return NextResponse.json({ erro: 'tipoVinculo invalido (comissionada ou sublocada)' }, { status: 400 })
    }
    const salonId = getSalonId(request)
    if (!salonId) return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })

    const geraFinanceiro = tipoVinculo === 'comissionada'

    const prof = await db.profissional.create({
      data: {
        salonId,
        nome,
        tipoVinculo,
        geraFinanceiro,
        aluguelMensal: aluguelMensal || 0,
        ativo: true,
      },
    })
    return NextResponse.json({
      id: prof.id,
      nome: prof.nome,
      tipoVinculo: prof.tipoVinculo,
      geraFinanceiro: prof.geraFinanceiro,
      aluguelMensal: prof.aluguelMensal,
    }, { status: 201 })
  } catch (error) {
    return NextResponse.json({ erro: 'Erro ao criar profissional' }, { status: 500 })
  }
}

// PUT - Atualizar profissional
export async function PUT(request: Request) {
  try {
    const body = await request.json()
    const { id, nome, tipoVinculo, aluguelMensal } = body
    if (!id) return NextResponse.json({ erro: 'id obrigatorio' }, { status: 400 })

    const salonId = getSalonId(request)
    if (!salonId) return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })

    const data: Record<string, unknown> = {}
    if (nome !== undefined) data.nome = nome
    if (tipoVinculo !== undefined) {
      if (!['comissionada', 'sublocada'].includes(tipoVinculo)) {
        return NextResponse.json({ erro: 'tipoVinculo invalido' }, { status: 400 })
      }
      data.tipoVinculo = tipoVinculo
      data.geraFinanceiro = tipoVinculo === 'comissionada'
    }
    if (aluguelMensal !== undefined) data.aluguelMensal = aluguelMensal

    const existing = await db.profissional.findFirst({ where: { id, salonId } })
    if (!existing) return NextResponse.json({ erro: 'Profissional nao encontrado' }, { status: 404 })
    const prof = await db.profissional.update({ where: { id }, data })
    return NextResponse.json({
      id: prof.id,
      nome: prof.nome,
      tipoVinculo: prof.tipoVinculo,
      geraFinanceiro: prof.geraFinanceiro,
      aluguelMensal: prof.aluguelMensal,
    })
  } catch (error) {
    return NextResponse.json({ erro: 'Erro ao atualizar profissional' }, { status: 500 })
  }
}

// DELETE - Desativar profissional (soft delete)
export async function DELETE(request: Request) {
  try {
    const salonId = getSalonId(request)
    if (!salonId) return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    if (!id) return NextResponse.json({ erro: 'id obrigatorio' }, { status: 400 })

    const existing = await db.profissional.findFirst({ where: { id, salonId } })
    if (!existing) return NextResponse.json({ erro: 'Profissional nao encontrado' }, { status: 404 })

    // Verifica se tem agendamentos pendentes
    const pendentes = await db.agendamento.count({
      where: { profissionalId: id, salonId, status: 'agendado' },
    })
    if (pendentes > 0) {
      return NextResponse.json({ erro: `Profissional tem ${pendentes} agendamento(s) pendente(s)` }, { status: 400 })
    }

    await db.profissional.update({ where: { id }, data: { ativo: false } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    return NextResponse.json({ erro: 'Erro ao desativar profissional' }, { status: 500 })
  }
}
