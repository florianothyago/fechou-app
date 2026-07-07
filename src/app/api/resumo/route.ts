import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const salonId = getSalonId(request)
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  const amanha = new Date(hoje)
  amanha.setDate(amanha.getDate() + 1)

  // Busca pagamentos de atendimentos finalizados hoje
  // com profissionais que geram financeiro (exclui sublocadas)
  const pagamentos = await db.pagamento.findMany({
    where: {
      dataPagamento: { gte: hoje, lt: amanha },
      agendamento: {
        salonId,
        status: 'finalizado',
        profissional: { geraFinanceiro: true },
      },
    },
    include: {
      agendamento: {
        include: {
          profissional: true,
        },
      },
    },
  })

  // Calcula faturamento bruto e lucro do salao (Fatia A)
  let faturamentoBruto = 0
  let lucroSalao = 0

  for (const pg of pagamentos) {
    faturamentoBruto += pg.valorTotal
  }

  // Comissoes apenas dos agendamentos pagos hoje (evita pegar comissoes de ontem)
  const agendamentoIdsHoje = pagamentos.map((pg) => pg.agendamentoId)
  const comissoes = agendamentoIdsHoje.length > 0
    ? await db.comissao.findMany({
        where: { agendamentoId: { in: agendamentoIdsHoje } },
        include: {
          beneficiarios: true,
          agendamento: { include: { profissional: true } },
        },
      })
    : []

  let totalComissaoProfissional = 0
  for (const c of comissoes) {
    const prof = c.agendamento.profissional
    if (prof && prof.geraFinanceiro) {
      for (const b of c.beneficiarios) {
        if (b.tipo === 'produto' || b.tipo === 'execucao') {
          totalComissaoProfissional += b.valor
        }
      }
    }
  }

  lucroSalao = faturamentoBruto - totalComissaoProfissional

  // Agrupa por forma de pagamento
  const porForma: Record<string, number> = {}
  for (const pg of pagamentos) {
    const forma = pg.formaPagamento as string
    porForma[forma] = (porForma[forma] || 0) + pg.valorTotal
  }

  const formaLabel: Record<string, string> = {
    dinheiro: 'Dinheiro',
    pix: 'PIX',
    debito: 'Debito',
    credito_vista: 'Credito a Vista',
    credito_parcelado: 'Credito Parcelado',
  }

  const formas = Object.entries(porForma).map(([forma, valor]) => ({
    forma: formaLabel[forma] || forma,
    valor: Math.round(valor * 100) / 100,
  }))

  // Busca profissionais sublocadas
  const profAluguel = await db.profissional.findMany({
    where: { salonId, tipoVinculo: 'sublocada', ativo: true, aluguelMensal: { gt: 0 } },
    select: { aluguelMensal: true },
  })
  const aluguelMensalTotal = Math.round(profAluguel.reduce((sum, p) => sum + p.aluguelMensal, 0) * 100) / 100
  const aluguelDiario = profAluguel.length > 0 ? Math.round((aluguelMensalTotal / 30) * 100) / 100 : 0

  return NextResponse.json({
    faturamentoBruto: Math.round(faturamentoBruto * 100) / 100,
    totalComissaoProfissional: Math.round(totalComissaoProfissional * 100) / 100,
    lucroSalao: Math.round(lucroSalao * 100) / 100,
    quantidadeAtendimentos: pagamentos.length,
    formas,
    aluguelMensal: aluguelMensalTotal,
    aluguelDiario,
    profissionaisAluguel: profAluguel.length,
  })
}