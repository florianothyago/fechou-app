import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const salonId = getSalonId(request)
  const clientes = await db.cliente.findMany({
    where: { ativo: true, salonId },
    orderBy: { nome: 'asc' },
  })
  return NextResponse.json(clientes.map(c => ({
    id: c.id,
    nome: c.nome,
    telefone: c.telefone,
  })))
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { nome, telefone } = body
    if (!nome) {
      return NextResponse.json({ erro: 'nome e obrigatorio' }, { status: 400 })
    }
    const salonId = getSalonId(request)
    if (!salonId) return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })
    const cliente = await db.cliente.create({
      data: { salonId, nome, telefone: telefone || '', ativo: true },
    })
    return NextResponse.json({ id: cliente.id, nome: cliente.nome, telefone: cliente.telefone }, { status: 201 })
  } catch (error) {
    return NextResponse.json({ erro: 'Erro ao criar cliente' }, { status: 500 })
  }
}