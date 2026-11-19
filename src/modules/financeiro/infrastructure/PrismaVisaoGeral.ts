import { db } from '@/lib/db'
import { assertActiveIdentity } from '@/modules/identidade'
import { ocupacaoFinanceira } from '@/modules/agenda'
import { retention } from '@/modules/clientes'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import { instantToCivilDate, toInstant, toIanaTimeZone } from '@/shared/civil-time'
import { NotFoundError, ValidationError } from '@/shared/errors/domain-errors'
import { requireRole, type TenantRequestContext } from '@/shared/http/tenant-context'
import { PrismaFinanceiroTx } from './PrismaFinanceiroTx'
import { consultarMesNaTransacao } from './PrismaMesV3'
import {
  acumuladoPrevisto,
  agruparOrigensClientes,
  apropriarPorDias,
  calcularJanelaOciosa,
  dividirEmBlocos,
  janelaVisao,
  serieMensalClientes,
} from '../application/queries/visao-geral'
import { centavos, reais } from '../application/use-cases/CaixaV3'

const add = (d: string, n: number) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10)
const days = (de: string, ate: string) => {
  const r: string[] = []
  for (let d = de; d <= ate; d = add(d, 1)) r.push(d)
  return r
}
const pct = (a: number, b: number) => (b ? Math.round(((a - b) * 10000) / b) / 100 : null)
const ocupacao = (x: { minutos: number; ocupados: number }) => (x.minutos ? Math.min(100, Math.round((x.ocupados * 100) / x.minutos)) : 0)

export async function visaoGeral(ctx: TenantRequestContext, periodo: string, ref: string, now = new Date()) {
  requireRole(ctx, ['gestor'])
  let w: ReturnType<typeof janelaVisao>
  try {
    w = janelaVisao(periodo, ref)
  } catch {
    throw new ValidationError('Período ou data inválidos')
  }
  const [currentOcc, previousOcc] = await Promise.all([
    ocupacaoFinanceira(ctx, w.de, w.ate),
    ocupacaoFinanceira(ctx, w.anteriorDe, w.anteriorAte),
  ])

  return withSerializableTx(db, async (tx) => {
    assertActiveIdentity(ctx, await new PrismaFinanceiroTx(tx, ctx).activeIdentity(ctx.userId))
    const salon = await tx.salon.findUnique({ where: { id: ctx.salonId }, select: { timeZone: true, cicloRetornoPadraoDias: true } })
    if (!salon) throw new NotFoundError()
    const today = salon.timeZone ? instantToCivilDate(toInstant(now), toIanaTimeZone(salon.timeZone)) : now.toISOString().slice(0, 10)
    const meses = [...new Set(days(w.anteriorDe, w.ate).map((d) => d.slice(0, 7)))]
    const mesesAtuais = [...new Set(days(w.de, w.ate).map((d) => d.slice(0, 7)))]
    const mesRows = await Promise.all(meses.map((m) => consultarMesNaTransacao(tx, ctx, m)))
    const monthly = Object.fromEntries(mesRows.map((m) => [m.mes, m]))
    const daily = Object.fromEntries(mesRows.flatMap((m) => m.porDia.map((d) => [d.data, centavos(d.faturamento)])))

    const [pagamentos, ledger, clientes, despesasMes] = await Promise.all([
      tx.pagamento.findMany({
        where: {
          agendamento: {
            salonId: ctx.salonId,
            status: 'finalizado',
            profissional: { salonId: ctx.salonId, geraFinanceiro: true },
            dataHora: { gte: new Date(w.anteriorDe + 'T00:00Z'), lt: new Date(add(w.ate, 1) + 'T00:00Z') },
          },
        },
        select: {
          valorServicos: true,
          valorGorjeta: true,
          valorTotal: true,
          agendamento: {
            select: {
              id: true,
              dataHora: true,
              clienteId: true,
              servico: { select: { id: true, nome: true } },
              profissional: { select: { id: true, nome: true, especialidade: true } },
              adicionais: { select: { adicional: { select: { preco: true } } } },
            },
          },
        },
      }),
      tx.ledger.findMany({
        where: {
          salonId: ctx.salonId,
          agendamento: { salonId: ctx.salonId, dataHora: { gte: new Date(w.anteriorDe + 'T00:00Z'), lt: new Date(add(w.ate, 1) + 'T00:00Z') } },
          OR: [{ tipoMovimento: 'comissao_profissional' }, { tipoMovimento: 'estorno' }],
        },
        select: { valor: true, tipoMovimento: true, agendamentoId: true, estornoDe: { select: { tipoMovimento: true } } },
      }),
      tx.cliente.findMany({
        where: { salonId: ctx.salonId, nome: { not: 'Bloqueio de Horario' } },
        select: {
          id: true,
          ativo: true,
          telefone: true,
          optOutComunicacao: true,
          origem: true,
          agendamentos: {
            where: { salonId: ctx.salonId },
            select: {
              dataHora: true,
              status: true,
              profissional: { select: { geraFinanceiro: true } },
              servico: { select: { precoBase: true } },
              adicionais: { select: { adicional: { select: { preco: true } } } },
            },
          },
        },
      }),
      tx.despesa
        ? tx.despesa.findMany({
            where: { salonId: ctx.salonId, competencia: { in: mesesAtuais } },
            select: { categoria: true, tipo: true, valorCentavos: true, competencia: true },
          })
        : Promise.resolve([]),
    ])

    const sum = (de: string, ate: string) => days(de, ate).reduce((s, d) => s + (daily[d] ?? 0), 0)
    const selectPayments = (de: string, ate: string) =>
      pagamentos.filter((p) => {
        const d = p.agendamento.dataHora.toISOString().slice(0, 10)
        return d >= de && d <= ate
      })

    const subtotal = (de: string, ate: string) => {
      const ps = selectPayments(de, ate)
      const ids = new Set(ps.map((p) => p.agendamento.id))
      const entries = ledger.filter((l) => l.agendamentoId && ids.has(l.agendamentoId))
      let tips = ps.reduce((s, p) => s + centavos(p.valorGorjeta), 0)
      for (const l of entries.filter((x) => x.tipoMovimento === 'estorno' && x.estornoDe?.tipoMovimento === 'receita')) {
        const p = ps.find((x) => x.agendamento.id === l.agendamentoId)
        if (!p || !p.valorTotal) throw new Error('Estorno sem pagamento correspondente')
        tips += centavos((l.valor * p.valorGorjeta) / p.valorTotal)
      }
      const credit = -entries
        .filter((x) => x.tipoMovimento === 'comissao_profissional' || x.estornoDe?.tipoMovimento === 'comissao_profissional')
        .reduce((s, x) => s + centavos(x.valor), 0)
      const comissao = credit - tips
      const parts = (f: (m: (typeof mesRows)[number]) => number) =>
        apropriarPorDias(de, ate, Object.fromEntries(meses.map((m) => [m, centavos(f(monthly[m]))])))
      const fixa = parts((m) => m.despesas.fixa)
      const variavel = parts((m) => m.despesas.variavel)
      const aluguel = parts((m) => m.aluguelSublocadas)
      const faturamento = sum(de, ate)
      return { ps, faturamento, comissao, aluguel, resultado: faturamento - comissao + aluguel - fixa - variavel, fixa, variavel }
    }

    const cur = subtotal(w.de, w.ate)
    const prev = subtotal(w.anteriorDe, w.anteriorAte)
    const atend = cur.ps.length
    const atendPrev = prev.ps.length
    const ticket = atend ? Math.round(cur.faturamento / atend) : 0
    const ticketPrev = atendPrev ? Math.round(prev.faturamento / atendPrev) : 0

    const firstVisitBeforePeriod = new Set(
      clientes
        .filter((c) => c.agendamentos.some((a) => a.status === 'finalizado' && a.dataHora.toISOString().slice(0, 10) < w.de))
        .map((c) => c.id),
    )

    const prevProfRev = new Map<string, number>()
    for (const p of prev.ps) {
      const rev = ledger.filter((l) => l.agendamentoId === p.agendamento.id && l.tipoMovimento === 'estorno' && l.estornoDe?.tipoMovimento === 'receita')
      const val = centavos(p.valorServicos) + rev.reduce((n, l) => n + (p.valorTotal ? centavos((l.valor * p.valorServicos) / p.valorTotal) : 0), 0)
      prevProfRev.set(p.agendamento.profissional.id, (prevProfRev.get(p.agendamento.profissional.id) ?? 0) + val)
    }

    const serviceMap = new Map<string, { servico: { id: string; nome: string }; faturamento: number; liquidoSalao: number; atendimentos: number }>()
    const profMap = new Map<
      string,
      { profissional: { id: string; nome: string }; especialidade: string | null; faturamento: number; atendimentos: number; ocupacaoPct: number; clients: Set<string> }
    >()
    let apptsComAdicional = 0
    let adicionaisTotalCentavos = 0

    for (const p of cur.ps) {
      const entries = ledger.filter((l) => l.agendamentoId === p.agendamento.id)
      const reversoes = entries.filter((l) => l.tipoMovimento === 'estorno' && l.estornoDe?.tipoMovimento === 'receita')
      const value = centavos(p.valorServicos) + reversoes.reduce((n, l) => n + (p.valorTotal ? centavos((l.valor * p.valorServicos) / p.valorTotal) : 0), 0)
      let tip = centavos(p.valorGorjeta)
      for (const l of reversoes) {
        if (p.valorTotal) tip += centavos((l.valor * p.valorGorjeta) / p.valorTotal)
      }
      const credit = -entries
        .filter((l) => l.tipoMovimento === 'comissao_profissional' || l.estornoDe?.tipoMovimento === 'comissao_profissional')
        .reduce((n, l) => n + centavos(l.valor), 0)
      const netSalon = value - (credit - tip)

      const adds = (p.agendamento as { adicionais?: Array<{ adicional?: { preco?: number } }> }).adicionais ?? []
      if (adds.length > 0) {
        apptsComAdicional++
        adicionaisTotalCentavos += adds.reduce((n, a) => n + centavos(a.adicional?.preco ?? 0), 0)
      }

      const s = serviceMap.get(p.agendamento.servico.id) ?? { servico: p.agendamento.servico, faturamento: 0, liquidoSalao: 0, atendimentos: 0 }
      s.faturamento += value
      s.liquidoSalao += netSalon
      s.atendimentos++
      serviceMap.set(s.servico.id, s)

      const pr = p.agendamento.profissional
      const prof = profMap.get(pr.id) ?? {
        profissional: { id: pr.id, nome: pr.nome },
        especialidade: (pr as { especialidade?: string | null }).especialidade ?? null,
        faturamento: 0,
        atendimentos: 0,
        ocupacaoPct: ocupacao(currentOcc.profissionais.find((x) => x.id === pr.id) ?? { minutos: 0, ocupados: 0 }),
        clients: new Set<string>(),
      }
      prof.faturamento += value
      prof.atendimentos++
      prof.clients.add(p.agendamento.clienteId)
      profMap.set(pr.id, prof)
    }

    const clientFinalizedTotal = new Map<string, number>()
    for (const c of clientes) {
      clientFinalizedTotal.set(c.id, c.agendamentos.filter((a) => a.status === 'finalizado' && a.dataHora.toISOString().slice(0, 10) <= w.ate).length)
    }

    const visited = new Set(cur.ps.map((p) => p.agendamento.clienteId))
    const novasClientes = clientes.filter((c) => visited.has(c.id) && !firstVisitBeforePeriod.has(c.id))
    const novas = novasClientes.length
    const retorno = visited.size - novas
    const retornoPct = visited.size > 0 ? Math.round((retorno * 100) / visited.size) : 0
    const sumidas = clientes.filter(
      (c) =>
        (c as { ativo?: boolean }).ativo !== false &&
        retention({
          ativo: true,
          optOutComunicacao: c.optOutComunicacao,
          telefone: c.telefone,
          datasVisitasFinalizadasUTC: c.agendamentos.filter((a) => a.status === 'finalizado' && a.dataHora.toISOString().slice(0, 10) <= today).map((a) => a.dataHora),
          temAgendamentoFuturoAtivo: false,
          dataUltimoDisparoPromoOuReativacaoUTC: null,
          hojeUTC: new Date(today + 'T00:00Z'),
          cicloDefaultSalaoDias: salon.cicloRetornoPadraoDias,
        }).atrasadaParaRetorno,
    ).length

    const porOrigem = agruparOrigensClientes(novasClientes.map((c) => (c as { origem?: string | null }).origem ?? null))
    const allApptsForSeries = clientes.flatMap((c) => c.agendamentos.map((a) => ({ dataCivil: a.dataHora.toISOString().slice(0, 10), clienteId: c.id, status: a.status })))
    const serieAnchor = today < w.ate ? today : w.ate
    const serieMensal = serieMensalClientes(serieAnchor, allApptsForSeries)

    const isNoShowStatus = (status: string) => status === 'no_show' || status === 'nao_compareceu' || status === 'nao-compareceu'
    let faltasQtd = 0
    let faltasValorCents = 0
    let canceladosQtd = 0
    let canceladosValorCents = 0
    let clientesReincidentesQtd = 0
    let faltasReincidentesQtd = 0
    for (const c of clientes) {
      const noShowsTotal = c.agendamentos.filter(
        (a) =>
          (a as { profissional?: { geraFinanceiro?: boolean } }).profissional?.geraFinanceiro !== false &&
          isNoShowStatus(a.status) &&
          a.dataHora.toISOString().slice(0, 10) <= w.ate,
      )
      let missedInPeriod = false
      for (const a of c.agendamentos) {
        if ((a as { profissional?: { geraFinanceiro?: boolean } }).profissional?.geraFinanceiro === false) continue
        const d = a.dataHora.toISOString().slice(0, 10)
        if (d < w.de || d > w.ate) continue
        const priceCents =
          centavos((a as { servico?: { precoBase?: number } }).servico?.precoBase ?? 0) +
          ((a as { adicionais?: Array<{ adicional?: { preco?: number } }> }).adicionais ?? []).reduce((s, ad) => s + centavos(ad.adicional?.preco ?? 0), 0)
        if (isNoShowStatus(a.status)) {
          faltasQtd++
          faltasValorCents += priceCents
          missedInPeriod = true
        } else if (a.status === 'cancelado') {
          canceladosQtd++
          canceladosValorCents += priceCents
        }
      }
      if (missedInPeriod && noShowsTotal.length >= 2) {
        clientesReincidentesQtd++
        faltasReincidentesQtd += noShowsTotal.length
      }
    }

    const monthDaysInPeriod: Record<string, number> = {}
    for (const d of days(w.de, w.ate)) monthDaysInPeriod[d.slice(0, 7)] = (monthDaysInPeriod[d.slice(0, 7)] ?? 0) + 1
    const catMap = new Map<string, { categoria: string; tipo: string; valorCentavos: number }>()
    for (const d of despesasMes as Array<{ categoria?: string; tipo: string; valorCentavos: number; competencia?: string }>) {
      const comp = d.competencia ?? w.de.slice(0, 7)
      const [cy, cm] = comp.split('-').map(Number)
      const totalDaysInMonth = cy && cm ? new Date(Date.UTC(cy, cm, 0)).getUTCDate() : 30
      const weight = (monthDaysInPeriod[comp] ?? totalDaysInMonth) / totalDaysInMonth
      const cat = d.categoria || 'Outros'
      const curCat = catMap.get(`${cat}:${d.tipo}`) ?? { categoria: cat, tipo: d.tipo, valorCentavos: 0 }
      curCat.valorCentavos += Math.round(d.valorCentavos * weight)
      catMap.set(`${cat}:${d.tipo}`, curCat)
    }
    const totalCatCents = [...catMap.values()].reduce((s, x) => s + x.valorCentavos, 0)
    const despesasPorCategoria = [...catMap.values()]
      .filter((x) => x.valorCentavos > 0)
      .sort((a, b) => b.valorCentavos - a.valorCentavos)
      .map((x) => ({
        categoria: x.categoria,
        tipo: x.tipo,
        valor: reais(x.valorCentavos),
        pct: totalCatCents > 0 ? Math.round((x.valorCentavos * 100) / totalCatCents) : 0,
      }))

    const blocos = dividirEmBlocos(w.de, w.ate, 4)
    const seriesResultado: number[] = []
    const seriesTicket: number[] = []
    const seriesRetorno: number[] = []
    for (const b of blocos) {
      const sub = subtotal(b.de, b.ate)
      seriesResultado.push(reais(sub.resultado))
      seriesTicket.push(sub.ps.length > 0 ? reais(Math.round(sub.faturamento / sub.ps.length)) : 0)
      const vSet = new Set(sub.ps.map((p) => p.agendamento.clienteId))
      const retCount = [...vSet].filter((id) => firstVisitBeforePeriod.has(id)).length
      seriesRetorno.push(vSet.size > 0 ? Math.round((retCount * 100) / vSet.size) : 0)
    }

    let accPrev = 0
    const acumuladoAnterior = days(w.anteriorDe, w.anteriorAte).map((data) => {
      accPrev += daily[data] ?? 0
      return { data, realizado: reais(accPrev) }
    })

    const occ = ocupacao(currentOcc)
    const occPrev = ocupacao(previousOcc)
    const occList = currentOcc.porHora.map((x) => ({ diaSemana: x.diaSemana, hora: x.hora, pct: ocupacao(x) }))

    return {
      periodo: { de: w.de, ate: w.ate, basis: 'appointment-civil' as const, timeZone: salon.timeZone },
      indicadores: {
        faturamento: reais(cur.faturamento),
        ticketMedio: reais(ticket),
        atendimentos: atend,
        ocupacaoPct: occ,
        resultado: reais(cur.resultado),
        retornoPct,
        horasLivresRestantes: Math.max(0, Math.round((currentOcc.minutos - currentOcc.ocupados) / 60)),
        variacaoPct: {
          faturamento: pct(cur.faturamento, prev.faturamento),
          ticketMedio: pct(ticket, ticketPrev),
          atendimentos: pct(atend, atendPrev),
          ocupacaoPct: pct(occ, occPrev),
        },
        series: { resultado: seriesResultado, ticketMedio: seriesTicket, retorno: seriesRetorno },
      },
      acumulado: acumuladoPrevisto(days(w.de, w.ate), currentOcc.diasUteis, today, daily),
      acumuladoAnterior,
      meta: null,
      divisaoReceita: {
        faturamentoBruto: reais(cur.faturamento),
        comissoesEquipe: reais(cur.comissao),
        aluguelSublocadas: reais(cur.aluguel),
        despesasFixas: reais(cur.fixa),
        despesasVariaveis: reais(cur.variavel),
        resultadoSalao: reais(cur.resultado),
        margemPct: cur.faturamento > 0 ? Math.round((cur.resultado * 1000) / cur.faturamento) / 10 : 0,
      },
      servicos: [...serviceMap.values()]
        .map((x) => ({
          servico: x.servico,
          atendimentos: x.atendimentos,
          faturamento: reais(x.faturamento),
          liquidoSalao: reais(x.liquidoSalao),
          margemSalaoPct: x.faturamento > 0 ? Math.round((x.liquidoSalao * 100) / x.faturamento) : 0,
        }))
        .sort((a, b) => b.faturamento - a.faturamento),
      adicionaisResumo: {
        percentualAtendimentos: atend > 0 ? Math.round((apptsComAdicional * 100) / atend) : 0,
        faturamentoTotal: reais(adicionaisTotalCentavos),
      },
      profissionais: [...profMap.values()]
        .map((x) => {
          const retClientCount = [...x.clients].filter((cid) => (clientFinalizedTotal.get(cid) ?? 0) >= 2).length
          return {
            profissional: x.profissional,
            especialidade: x.especialidade,
            faturamento: reais(x.faturamento),
            atendimentos: x.atendimentos,
            ocupacaoPct: x.ocupacaoPct,
            ticketMedio: x.atendimentos > 0 ? reais(Math.round(x.faturamento / x.atendimentos)) : 0,
            retornoPct: x.clients.size > 0 ? Math.round((retClientCount * 100) / x.clients.size) : 0,
            variacaoPct: pct(x.faturamento, prevProfRev.get(x.profissional.id) ?? 0),
          }
        })
        .sort((a, b) => b.faturamento - a.faturamento),
      clientes: {
        novas,
        retorno,
        sumidas,
        serieMensal,
        porOrigem,
        perdas: {
          faltasQtd,
          faltasValor: reais(faltasValorCents),
          canceladosQtd,
          canceladosValor: reais(canceladosValorCents),
          clientesReincidentesQtd,
          faltasReincidentesQtd,
        },
      },
      ocupacaoPorHora: occList,
      janelaOciosa: calcularJanelaOciosa(occList, reais(ticket)),
      despesasPorTipo: { fixa: reais(cur.fixa), variavel: reais(cur.variavel) },
      despesasPorCategoria,
    }
  })
}
