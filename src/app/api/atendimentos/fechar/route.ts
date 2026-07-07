import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'

export const dynamic = 'force-dynamic'

interface FecharRequest {
  agendamentoId: string
  formaPagamento: 'dinheiro' | 'pix' | 'debito' | 'credito_vista' | 'credito_parcelado'
  reguaNome?: string
  valorCobrado?: number
  valorGorjeta?: number
}

export async function POST(request: Request) {
  try {
    const body: FecharRequest = await request.json()
    const { agendamentoId, formaPagamento, reguaNome, valorCobrado, valorGorjeta } = body

    if (!agendamentoId || !formaPagamento) {
      return NextResponse.json({ erro: 'agendamentoId e formaPagamento sao obrigatorios' }, { status: 400 })
    }

    const salonId = getSalonId(request)

    const agendamento = await db.agendamento.findFirst({
      where: { id: agendamentoId, salonId },
      include: { profissional: true, servico: true, adicionais: { include: { adicional: true } } },
    })

    if (!agendamento) return NextResponse.json({ erro: 'Agendamento nao encontrado' }, { status: 404 })
    if (agendamento.status !== 'agendado') return NextResponse.json({ erro: `Agendamento ja esta ${agendamento.status}` }, { status: 400 })

    const profissional = agendamento.profissional
    const profissionalId = profissional.id
    const isSublocada = profissional.tipoVinculo === 'sublocada' && profissional.aluguelMensal > 0

    // Sublocada: 100% vai pra profissional, 0% pro salao
    if (isSublocada) {
      const valorTotalServicos = agendamento.servico.precoBase + (agendamento.adicionais?.reduce((sum, a) => sum + a.adicional.preco, 0) ?? 0)
      const gorjeta = (valorGorjeta !== undefined && valorGorjeta !== null) ? Math.round(Number(valorGorjeta) * 100) / 100 : 0

      await db.$transaction(async (tx) => {
        await tx.agendamento.update({ where: { id: agendamentoId }, data: { status: 'finalizado' } })
        await tx.pagamento.create({
          data: { agendamentoId, formaPagamento, valorTotal: valorTotalServicos + gorjeta, valorServicos: valorTotalServicos, valorGorjeta: gorjeta, dataPagamento: new Date() },
        })
        await tx.ledger.create({
          data: { salonId, agendamentoId, tipoMovimento: 'receita_sublocada', descricao: `Sublocada: ${profissional.nome} - ${agendamento.servico.nome} (100% profissional)`, valor: valorTotalServicos, profissionalId },
        })
      })

      return NextResponse.json({
        agendamentoId, status: 'finalizado', valorTotal: valorTotalServicos + gorjeta,
        valorCheio: valorTotalServicos, descontoAplicado: 0, gorjeta, formaPagamento,
        reguaUsada: 'sublocada',
        comissao: { fatiaA: 0, fatiaB: 0, fatiaC: 0, totalProfissional: valorTotalServicos, lucroSalao: 0 },
      })
    }

    // Comissionadas: busca regua
    const whereRegua = reguaNome ? { servicoId: agendamento.servicoId, nome: reguaNome } : { servicoId: agendamento.servicoId }
    const reguas = await db.reguaComissao.findMany({ where: whereRegua })
    if (reguas.length === 0) return NextResponse.json({ erro: 'Nenhuma regua de comissao encontrada para este servico' }, { status: 400 })
    const regua = reguas[0]

    const valorCheioPrincipal = agendamento.servico.precoBase
    const valorPrincipal = (valorCobrado !== undefined && valorCobrado !== null && valorCobrado < valorCheioPrincipal)
      ? Math.round(Number(valorCobrado) * 100) / 100 : valorCheioPrincipal
    const descontoAplicado = Math.round((valorCheioPrincipal - valorPrincipal) * 100) / 100

    const valorA = Math.round((valorPrincipal * regua.percentualA) / 100 * 100) / 100
    const valorB = Math.round((valorPrincipal * regua.percentualB) / 100 * 100) / 100
    const valorC = Math.round((valorPrincipal * regua.percentualC) / 100 * 100) / 100

    let valorTotalAdicionais = 0
    const comissoesAdicionais: Array<{ adicionalId: string; valorItem: number; valorA: number; valorB: number; valorC: number }> = []

    for (const agendAdic of agendamento.adicionais) {
      const adicional = agendAdic.adicional
      const valorAdic = adicional.preco
      valorTotalAdicionais += valorAdic
      if (adicional.modoComissao === 'fixo') {
        comissoesAdicionais.push({ adicionalId: adicional.id, valorItem: valorAdic, valorA: Math.round((valorAdic - adicional.valorFixo) * 100) / 100, valorB: 0, valorC: adicional.valorFixo })
      } else if (adicional.modoComissao === 'herda') {
        comissoesAdicionais.push({ adicionalId: adicional.id, valorItem: valorAdic, valorA: Math.round((valorAdic * regua.percentualA) / 100 * 100) / 100, valorB: Math.round((valorAdic * regua.percentualB) / 100 * 100) / 100, valorC: Math.round((valorAdic * regua.percentualC) / 100 * 100) / 100 })
      } else {
        const reguaAdic = await db.reguaComissaoAdicional.findFirst({ where: { adicionalId: adicional.id } })
        comissoesAdicionais.push({ adicionalId: adicional.id, valorItem: valorAdic, valorA: Math.round((valorAdic * (reguaAdic?.percentualA ?? 100)) / 100 * 100) / 100, valorB: Math.round((valorAdic * (reguaAdic?.percentualB ?? 0)) / 100 * 100) / 100, valorC: Math.round((valorAdic * (reguaAdic?.percentualC ?? 0)) / 100 * 100) / 100 })
      }
    }

    const valorTotal = valorPrincipal + valorTotalAdicionais
    const gorjeta = (valorGorjeta !== undefined && valorGorjeta !== null) ? Math.round(Number(valorGorjeta) * 100) / 100 : 0

    const resultado = await db.$transaction(async (tx) => {
      await tx.agendamento.update({ where: { id: agendamentoId }, data: { status: 'finalizado' } })
      await tx.pagamento.create({ data: { agendamentoId, formaPagamento, valorTotal: valorTotal + gorjeta, valorServicos: valorTotal, valorGorjeta: gorjeta, dataPagamento: new Date() } })

      const comissaoPrincipal = await tx.comissao.create({ data: { agendamentoId, itemTipo: 'principal', itemId: agendamento.servicoId, reguaNome: regua.nome, valorItem: valorPrincipal } })
      await tx.comissaoBeneficiario.createMany({ data: [
        { comissaoId: comissaoPrincipal.id, tipo: 'salao', profissionalId: null, valor: valorA },
        { comissaoId: comissaoPrincipal.id, tipo: 'produto', profissionalId, valor: valorB },
        { comissaoId: comissaoPrincipal.id, tipo: 'execucao', profissionalId, valor: valorC },
      ] })

      for (const ca of comissoesAdicionais) {
        const comissaoAdic = await tx.comissao.create({ data: { agendamentoId, itemTipo: 'adicional', itemId: ca.adicionalId, reguaNome: regua.nome, valorItem: ca.valorItem } })
        await tx.comissaoBeneficiario.createMany({ data: [
          { comissaoId: comissaoAdic.id, tipo: 'salao', profissionalId: null, valor: ca.valorA },
          { comissaoId: comissaoAdic.id, tipo: 'produto', profissionalId, valor: ca.valorB },
          { comissaoId: comissaoAdic.id, tipo: 'execucao', profissionalId, valor: ca.valorC },
        ] })
      }

      let totalComissaoProfissional = valorB + valorC
      for (const ca of comissoesAdicionais) totalComissaoProfissional += ca.valorB + ca.valorC

      if (totalComissaoProfissional > 0) {
        await tx.saldoProfissional.upsert({
          where: { profissionalId },
          create: { profissionalId, salonId, saldoAPagar: totalComissaoProfissional },
          update: { saldoAPagar: { increment: totalComissaoProfissional } },
        })
      }

      await tx.ledger.create({ data: { salonId, agendamentoId, tipoMovimento: 'receita', descricao: `Receita: ${profissional.nome} - ${regua.nome}`, valor: valorTotal } })
      await tx.ledger.create({ data: { salonId, agendamentoId, tipoMovimento: 'comissao_profissional', descricao: `Comissao: ${profissional.nome}`, valor: -totalComissaoProfissional, profissionalId } })

      return { agendamentoId, status: 'finalizado', valorTotal: valorTotal + gorjeta, valorCheio: valorCheioPrincipal + valorTotalAdicionais, descontoAplicado, gorjeta, formaPagamento, reguaUsada: regua.nome, comissao: { fatiaA: valorA, fatiaB: valorB, fatiaC: valorC, totalProfissional: totalComissaoProfissional, lucroSalao: valorTotal - totalComissaoProfissional } }
    })

    return NextResponse.json(resultado)
  } catch (error) {
    console.error('Erro ao fechar atendimento:', error)
    return NextResponse.json({ erro: 'Erro interno ao fechar atendimento' }, { status: 500 })
  }
}
