import { db } from '@/lib/db'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

/**
 * GET /api/agenda/publica?slug=studio-da-ana
 *
 * Retorna todos os dados necessários para a página de agendamento público:
 * - dados do salão
 * - profissionais ativos
 * - serviços ativos com preço, duração e upsells
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const slug = searchParams.get('slug')

    if (!slug) {
      return NextResponse.json({ erro: 'slug obrigatorio' }, { status: 400 })
    }

    const salon = await db.salon.findUnique({ where: { slug } })
    if (!salon) {
      return NextResponse.json({ erro: 'Salao nao encontrado' }, { status: 404 })
    }

    const [profissionais, servicos] = await Promise.all([
      db.profissional.findMany({
        where: { salonId: salon.id, ativo: true },
        orderBy: { nome: 'asc' },
        select: { id: true, nome: true },
      }),
      db.servico.findMany({
        where: { salonId: salon.id, ativo: true },
        orderBy: { nome: 'asc' },
        include: {
          upsells: {
            where: { adicional: { is: { salonId: salon.id, ativo: true } } },
            include: {
              adicional: {
                select: { id: true, nome: true, preco: true, duracaoMinutos: true },
              },
            },
          },
        },
      }),
    ])

    return NextResponse.json({
      salon: {
        id: salon.id,
        nome: salon.nome,
      },
      profissionais,
      servicos: servicos.map(s => ({
        id: s.id,
        nome: s.nome,
        precoBase: s.precoBase,
        duracaoMinutos: s.duracaoMinutos,
        upsells: s.upsells.map(u => ({
            id: u.adicional.id,
            nome: u.adicional.nome,
            preco: u.adicional.preco,
            duracaoMinutos: u.adicional.duracaoMinutos,
          })),
      })),
    })
  } catch (error) {
    console.error('Erro ao buscar dados publicos:', error)
    return NextResponse.json({ erro: 'Erro interno' }, { status: 500 })
  }
}
