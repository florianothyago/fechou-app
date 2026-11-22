import { centavos, reais } from '../use-cases/CaixaV3'
import { validarMes } from '../use-cases/DespesasV3'

export type MesDados = {
  pagamentos: { data: string; servicos: number; gorjeta: number; profissional?: { id: string; nome: string } }[]
  creditos: number
  estornoReceita: number
  estornoGorjeta: number
  aluguel: number
  despesas: { tipo: string; valorCentavos: number }[]
  repasses: number
  saldo: number
  estornosPorDia?: { data: string; valor: number; profissionalId?: string }[]
  faturamentoAnterior?: number
  partesProfissionais?: Record<string, number>
  sublocadasAtivas?: { id: string; nome: string; aluguelMensal: number }[]
  pagamentosSublocadas?: { data: string; servicos: number; profissional: { id: string; nome: string } }[]
}

export function montarMes(mes: string, d: MesDados) {
  validarMes(mes)
  const total = (key: 'servicos' | 'gorjeta') => d.pagamentos.reduce((s, p) => s + centavos(p[key]), 0)
  const faturamento = total('servicos') + centavos(d.estornoReceita)
  const gorjetas = total('gorjeta') + centavos(d.estornoGorjeta)
  const comissoes = centavos(d.creditos) - gorjetas
  const fixa = d.despesas.filter((x) => x.tipo === 'fixa').reduce((s, x) => s + x.valorCentavos, 0)
  const variavel = d.despesas.filter((x) => x.tipo === 'variavel').reduce((s, x) => s + x.valorCentavos, 0)
  const [y, m] = mes.split('-').map(Number)
  const dias = new Date(Date.UTC(y, m, 0)).getUTCDate()

  const profissionais = [
    ...new Map(d.pagamentos.filter((p) => p.profissional).map((p) => [p.profissional!.id, p.profissional!])).values(),
  ]
  const comissionadas = profissionais.map((profissional) => {
    const ps = d.pagamentos.filter((p) => p.profissional?.id === profissional.id)
    const f =
      ps.reduce((s, p) => s + centavos(p.servicos), 0) +
      (d.estornosPorDia ?? [])
        .filter((e) => e.profissionalId === profissional.id)
        .reduce((s, e) => s + centavos(e.valor), 0)
    const ticketMedioCentavos = ps.length ? Math.round(f / ps.length) : 0
    const parteDela = d.partesProfissionais?.[profissional.id] ?? 0
    const ficouComSalao = reais(f - centavos(parteDela))
    return {
      profissional,
      tipoVinculo: 'comissionada' as const,
      atendimentos: ps.length,
      faturou: reais(f),
      ticketMedio: reais(ticketMedioCentavos),
      parteDela,
      ficouComSalao,
      faturouCentavos: f,
      ticketMedioCentavos,
      parteDelaCentavos: centavos(parteDela),
    }
  })

  const sublocadas = (d.sublocadasAtivas ?? []).map((sub) => {
    const ps = (d.pagamentosSublocadas ?? []).filter((p) => p.profissional.id === sub.id)
    const f = ps.reduce((s, p) => s + centavos(p.servicos), 0)
    const ticketMedioCentavos = ps.length ? Math.round(f / ps.length) : 0
    return {
      profissional: { id: sub.id, nome: sub.nome },
      tipoVinculo: 'sublocada' as const,
      atendimentos: ps.length,
      faturou: reais(f),
      ticketMedio: reais(ticketMedioCentavos),
      parteDela: reais(f),
      ficouComSalao: reais(centavos(sub.aluguelMensal)),
      faturouCentavos: f,
      ticketMedioCentavos,
      parteDelaCentavos: f,
    }
  })

  const porProfissional = [...comissionadas, ...sublocadas]
  const anterior = d.faturamentoAnterior === undefined ? null : centavos(d.faturamentoAnterior)
  const resultadoCentavos = faturamento - comissoes + centavos(d.aluguel) - fixa - variavel
  const margemPct = faturamento > 0 ? Math.round((resultadoCentavos * 1000) / faturamento) / 10 : 0
  const faltaParaCobrirDespesas = resultadoCentavos < 0 ? reais(-resultadoCentavos) : 0

  return {
    mes,
    basis: 'appointment-civil' as const,
    faturamento: reais(faturamento),
    ficouComSalao: reais(faturamento - comissoes),
    atendimentos: d.pagamentos.length,
    variacaoPct: anterior ? Math.round(((faturamento - anterior) * 10000) / anterior) / 100 : null,
    porProfissional,
    comissoes: reais(comissoes),
    gorjetas: reais(gorjetas),
    aluguelSublocadas: d.aluguel,
    despesas: { fixa: reais(fixa), variavel: reais(variavel) },
    resultado: reais(resultadoCentavos),
    margemPct,
    faltaParaCobrirDespesas,
    repassesPagos: d.repasses,
    saldoPendente: d.saldo,
    porDia: Array.from({ length: dias }, (_, i) => {
      const data = `${mes}-${String(i + 1).padStart(2, '0')}`
      return {
        data,
        faturamento: reais(
          d.pagamentos.filter((p) => p.data === data).reduce((s, p) => s + centavos(p.servicos), 0) +
            (d.estornosPorDia ?? []).filter((x) => x.data === data).reduce((s, x) => s + centavos(x.valor), 0),
        ),
      }
    }),
  }
}

export function mesCSV(d: ReturnType<typeof montarMes>) {
  const cell = (v: unknown) => '"' + String(v).replace(/"/g, '""') + '"'
  const rows = [
    ['mes', 'faturamento', 'comissoes', 'gorjetas', 'aluguelSublocadas', 'despesasFixas', 'despesasVariaveis', 'resultado', 'repassesPagos', 'saldoPendente'],
    [d.mes, d.faturamento, d.comissoes, d.gorjetas, d.aluguelSublocadas, d.despesas.fixa, d.despesas.variavel, d.resultado, d.repassesPagos, d.saldoPendente],
    [],
    ['data', 'faturamento'],
    ...d.porDia.map((x) => [x.data, x.faturamento]),
  ]
  return '\uFEFF' + rows.map((r) => r.map(cell).join(';')).join('\r\n')
}
