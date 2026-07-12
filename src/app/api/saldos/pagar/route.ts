import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const salonId = getSalonId(request)
    if (!salonId) return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })
    const body = await request.json()
    const { profissionalId, valor } = body
    const valorInformado = Number(valor)

    if (!profissionalId || Number.isNaN(valorInformado) || valorInformado <= 0) {
      return NextResponse.json(
        { erro: 'profissionalId e valor sao obrigatorios' },
        { status: 400 }
      )
    }

    // Busca saldo
    const saldo = await db.saldoProfissional.findFirst({
      where: { profissionalId, salonId },
      include: { profissional: true, salon: true },
    })

    if (!saldo) {
      return NextResponse.json({ erro: 'Saldo nao encontrado' }, { status: 404 })
    }

    if (valorInformado > saldo.saldoAPagar) {
      return NextResponse.json(
        { erro: `Valor excede o saldo disponivel (${saldo.saldoAPagar.toFixed(2)})` },
        { status: 400 }
      )
    }

    const valorRepasse = Number(Math.min(valorInformado, saldo.saldoAPagar).toFixed(2))

    // Transacao: atualiza saldo + registra ledger
    const resultado = await db.$transaction(async (tx) => {
      const novoSaldo = await tx.saldoProfissional.update({
        where: { profissionalId },
        data: { saldoAPagar: { decrement: valorRepasse } },
        include: { profissional: true },
      })

      await tx.ledger.create({
        data: {
          salonId: saldo.salonId,
          agendamentoId: null,
          tipoMovimento: 'pagamento_profissional',
          descricao: `Repasse: ${saldo.profissional.nome} - R$ ${valorRepasse.toFixed(2)}`,
          valor: -valorRepasse,
          profissionalId,
        },
      })

      return {
        profissional: saldo.profissional.nome,
        valorRepasse: valorRepasse,
        saldoRestante: novoSaldo.saldoAPagar,
      }
    })

    return NextResponse.json(resultado)
  } catch (error) {
    console.error('Erro ao processar repasse:', error)
    return NextResponse.json({ erro: 'Erro interno' }, { status: 500 })
  }
}
