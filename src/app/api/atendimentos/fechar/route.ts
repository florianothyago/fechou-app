import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId, getProfissionalId, getUserRole } from '@/lib/auth'
import { fecharAtendimento as calcularComissoes } from '@/domain/comissao/ComissionEngine'
import type { Adicional as DomainAdicional, ItemComanda, RegraComissao, ServicoPrincipal } from '@/domain/comissao/types'
import { withSerializableRetry } from '@/lib/prisma-retry'

export const dynamic = 'force-dynamic'

interface FecharRequest {
  agendamentoId: string
  formaPagamento: 'dinheiro' | 'pix' | 'debito' | 'credito_vista' | 'credito_parcelado'
  reguaNome?: string
  valorCobrado?: number
  valorGorjeta?: number
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

function totalPorTipo(item: { beneficiarios: Array<{ tipo: string; valor: number }> }, tipo: string): number {
  return round2(item.beneficiarios
    .filter(b => b.tipo === tipo)
    .reduce((sum, b) => sum + b.valor, 0))
}

export async function POST(request: Request) {
  try {
    const body: FecharRequest = await request.json()
    const { agendamentoId, formaPagamento, reguaNome, valorCobrado, valorGorjeta } = body

    if (!agendamentoId || !formaPagamento) {
      return NextResponse.json({ erro: 'agendamentoId e formaPagamento sao obrigatorios' }, { status: 400 })
    }

    const valorCobradoNumero = valorCobrado === undefined ? undefined : Number(valorCobrado)
    const valorGorjetaNumero = valorGorjeta === undefined ? undefined : Number(valorGorjeta)
    if ((valorCobradoNumero !== undefined && (!Number.isFinite(valorCobradoNumero) || valorCobradoNumero < 0)) ||
      (valorGorjetaNumero !== undefined && (!Number.isFinite(valorGorjetaNumero) || valorGorjetaNumero < 0))) {
      return NextResponse.json({ erro: 'Valores cobrados e gorjeta devem ser numeros nao negativos' }, { status: 400 })
    }

    const salonId = getSalonId(request)
    if (!salonId) return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })

    const userRole = getUserRole(request)
    const requesterProfissionalId = getProfissionalId(request)

    const agendamento = await db.agendamento.findFirst({
      where: { id: agendamentoId, salonId },
      include: { profissional: true, servico: true, adicionais: { include: { adicional: true } } },
    })

    if (!agendamento) return NextResponse.json({ erro: 'Agendamento nao encontrado' }, { status: 404 })

    if (userRole === 'profissional' && agendamento.profissionalId !== requesterProfissionalId) {
      return NextResponse.json({ erro: 'Acesso negado: profissional so pode fechar comanda propria' }, { status: 403 })
    }

    if (agendamento.status !== 'agendado') return NextResponse.json({ erro: `Agendamento ja esta ${agendamento.status}` }, { status: 400 })

    const profissional = agendamento.profissional
    const profissionalId = profissional.id
    const isSublocada = profissional.tipoVinculo === 'sublocada' && profissional.aluguelMensal > 0

    const whereRegua = reguaNome ? { servicoId: agendamento.servicoId, nome: reguaNome } : { servicoId: agendamento.servicoId }
    const reguas = await db.reguaComissao.findMany({ where: whereRegua })
    if (!isSublocada && reguas.length === 0) return NextResponse.json({ erro: 'Nenhuma regua de comissao encontrada para este servico' }, { status: 400 })
    const regua = reguas[0]

    const valorCheioPrincipal = agendamento.servico.precoBase
    const valorPrincipal = (valorCobradoNumero !== undefined && valorCobradoNumero < valorCheioPrincipal)
      ? round2(valorCobradoNumero) : valorCheioPrincipal
    const descontoAplicado = round2(valorCheioPrincipal - valorPrincipal)

    const reguaDomain: RegraComissao = regua
      ? { id: regua.id, nome: regua.nome, percentualA: regua.percentualA, percentualB: regua.percentualB, percentualC: regua.percentualC }
      : { id: 'sublocada', nome: 'sublocada', percentualA: 0, percentualB: 0, percentualC: 0 }

    const servicoDomain: ServicoPrincipal = {
      id: agendamento.servico.id,
      nome: agendamento.servico.nome,
      precoBase: agendamento.servico.precoBase,
      duracaoMinutos: agendamento.servico.duracaoMinutos,
      reguas: regua ? [reguaDomain] : [],
    }

    const items: ItemComanda[] = [{
      tipo: 'principal',
      servico: servicoDomain,
      reguaAplicada: reguaDomain,
      executanteId: profissionalId,
      fornecedorId: null,
      valorFinal: valorPrincipal,
      sublocada: isSublocada,
    }]

    for (const agendAdic of agendamento.adicionais) {
      const adicional = agendAdic.adicional
      const reguasAdicional = !isSublocada && adicional.modoComissao === 'proprio'
        ? await db.reguaComissaoAdicional.findMany({ where: { adicionalId: adicional.id }, orderBy: { nome: 'asc' } })
        : []
      const reguaPropria = reguasAdicional[0]

      if (!isSublocada && adicional.modoComissao === 'proprio' && !reguaPropria) {
        return NextResponse.json({ erro: `Adicional ${adicional.nome} nao possui regua de comissao propria` }, { status: 400 })
      }

      const adicionalDomain: DomainAdicional = {
        id: adicional.id,
        nome: adicional.nome,
        preco: adicional.preco,
        duracaoMinutos: adicional.duracaoMinutos,
        modoComissao: adicional.modoComissao as DomainAdicional['modoComissao'],
        valorFixo: adicional.valorFixo,
        reguas: reguasAdicional.map(r => ({
          id: r.id,
          nome: r.nome,
          percentualA: r.percentualA,
          percentualB: r.percentualB,
          percentualC: r.percentualC,
        })),
      }

      items.push({
        tipo: 'adicional',
        adicional: adicionalDomain,
        reguaPrincipal: reguaDomain,
        reguaPropria: reguaPropria ? {
          id: reguaPropria.id,
          nome: reguaPropria.nome,
          percentualA: reguaPropria.percentualA,
          percentualB: reguaPropria.percentualB,
          percentualC: reguaPropria.percentualC,
        } : null,
        executanteId: agendAdic.profissionalId,
        fornecedorId: agendAdic.fornecedorId,
        sublocada: isSublocada,
      })
    }

    const resultadoComissao = calcularComissoes(items)
    const valorTotal = resultadoComissao.totalFaturamento
    const gorjeta = valorGorjetaNumero !== undefined ? round2(valorGorjetaNumero) : 0
    const comissaoPrincipal = resultadoComissao.comissoes.find(c => c.itemTipo === 'principal')
    const fatiaA = comissaoPrincipal ? totalPorTipo(comissaoPrincipal, 'salao') : 0
    const fatiaB = comissaoPrincipal ? totalPorTipo(comissaoPrincipal, 'produto') : 0
    const fatiaC = comissaoPrincipal ? totalPorTipo(comissaoPrincipal, 'execucao') : 0
    const totalComissaoProfissional = round2(Object.values(resultadoComissao.totalProfissionais).reduce((sum, valor) => sum + valor, 0))

    const resultado = await withSerializableRetry(() => db.$transaction(async (tx) => {
      const updated = await tx.agendamento.updateMany({
        where: { id: agendamentoId, salonId, status: 'agendado' },
        data: { status: 'finalizado' },
      })
      if (updated.count === 0) {
        throw new Error('AGENDAMENTO_JA_FECHADO')
      }

      await tx.pagamento.create({ data: { agendamentoId, formaPagamento, valorTotal: valorTotal + gorjeta, valorServicos: valorTotal, valorGorjeta: gorjeta, dataPagamento: new Date() } })

      if (!isSublocada) {
        for (const comissao of resultadoComissao.comissoes) {
          const comissaoCriada = await tx.comissao.create({
            data: {
              agendamentoId,
              itemTipo: comissao.itemTipo,
              itemId: comissao.itemId,
              reguaNome: comissao.reguaNome,
              valorItem: comissao.valorItem,
            },
          })
          const beneficiarios = comissao.beneficiarios
            .filter(b => b.valor > 0)
            .map(b => ({
              comissaoId: comissaoCriada.id,
              tipo: b.tipo,
              profissionalId: b.profissionalId,
              valor: b.valor,
            }))
          if (beneficiarios.length > 0) {
            await tx.comissaoBeneficiario.createMany({ data: beneficiarios })
          }
        }

        for (const [profId, valor] of Object.entries(resultadoComissao.totalProfissionais)) {
          if (valor > 0) {
            await tx.saldoProfissional.upsert({
              where: { profissionalId: profId },
              create: { profissionalId: profId, salonId, saldoAPagar: valor },
              update: { saldoAPagar: { increment: valor } },
            })
          }
        }
      }

      await tx.ledger.create({ data: { salonId, agendamentoId, tipoMovimento: isSublocada ? 'receita_sublocada' : 'receita', descricao: `Receita: ${profissional.nome} - ${reguaDomain.nome}`, valor: valorTotal, profissionalId: isSublocada ? profissionalId : null } })
      if (!isSublocada) {
        for (const [profId, valor] of Object.entries(resultadoComissao.totalProfissionais)) {
          if (valor > 0) {
            await tx.ledger.create({ data: { salonId, agendamentoId, tipoMovimento: 'comissao_profissional', descricao: `Comissao profissional`, valor: -valor, profissionalId: profId } })
          }
        }
      }

      return { agendamentoId, status: 'finalizado', valorTotal: valorTotal + gorjeta, valorCheio: valorCheioPrincipal + agendamento.adicionais.reduce((sum, item) => sum + item.adicional.preco, 0), descontoAplicado, gorjeta, formaPagamento, reguaUsada: reguaDomain.nome, comissao: { fatiaA, fatiaB, fatiaC, totalProfissional: totalComissaoProfissional, lucroSalao: resultadoComissao.totalSalao } }
    }))

    return NextResponse.json(resultado)
  } catch (error) {
    if (error instanceof Error && error.message === 'AGENDAMENTO_JA_FECHADO') {
      return NextResponse.json({ erro: 'Agendamento ja esta finalizado' }, { status: 400 })
    }
    console.error('Erro ao fechar atendimento:', error)
    return NextResponse.json({ erro: 'Erro interno ao fechar atendimento' }, { status: 500 })
  }
}
