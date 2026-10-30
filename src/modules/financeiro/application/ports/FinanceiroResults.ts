export type SaldosResult = { profissionais: { profissionalId: string; nome: string; tipoVinculo: string; geraFinanceiro: boolean; saldoAPagar: number; }[]; totalGeral: number; }
export type ProfissionalResult = { profissional: { id: string; nome: string; tipoVinculo: string; geraFinanceiro: boolean; aluguelMensal: number; ativo: boolean; }; salao: { nome: string; slug: string; horaAbertura: number; horaFechamento: number; }; resumo: { agendamentosHoje: number; totalAtendidos: number; saldoAPagar: number; servicosVinculados: { id: string; nome: string; duracaoMinutos: number; precoBase: number; }[]; }; }
export type HistoricoResult = { itens: { id: string; data: string; horario: string; cliente: string; profissional: string; servico: string; valor: number; formaPagamento: string; formaLabel: string; }[]; resumoDiario: { dia: string; total: number; }[]; total: number; quantidade: number; unit: 'BRL'; series: { date: string; total: number }[]; period: { fromInclusive: string; toExclusive: string; basis: 'appointment-civil' | 'settlement-instant'; timeZone: string | null }; }
export type FinancialPeriod = { fromInclusive: string; toExclusive: string; basis: 'appointment-civil' | 'settlement-instant'; timeZone: string }
export type ResumoResult = { period: FinancialPeriod; mes: { period: FinancialPeriod; faturamentoBruto: number; quantidadeAtendimentos: number; }; faturamentoBruto: number; totalComissaoProfissional: number; lucroSalao: number; quantidadeAtendimentos: number; formas: { forma: string; valor: number; }[]; aluguelMensal: number; aluguelDiario: number; profissionaisAluguel: number; }
export type ClosingContextResult = { id: string; client: string; service: string; serviceId: string; price: number; additions: string[]; status: string; itens?: { id:string; nome:string; tipo:'servico'|'adicional'; valor:number }[] }
export type ClosePreview = { proximoRepasse?: {quando:string;regra:string}|null; agendamentoId: string; unit: 'BRL'; valorServicos: number; valorGorjeta: number; valorTotal: number; descontoAplicado: number; distribuicao: { salao: number; profissionais: { profissionalId: string; valor: number }[] }; previewVersion: string }
export type FinancialMovementItem = {
  id: string
  kind: string
  amount: number
  occurredAt: string
  profissionalId: string | null
  agendamentoId: string | null
  estornoDeId: string | null
  reversed: boolean
  canReverse: boolean
  description: string
}
export type FinancialMovementsResult = {
  unit: 'BRL'
  items: FinancialMovementItem[]
  nextCursor: string | null
}
