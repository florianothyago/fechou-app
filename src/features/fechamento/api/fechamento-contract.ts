export type ClosingItem = { id: string; nome: string; tipo: 'servico' | 'adicional'; valor: number }

export type ClosingAppointment = {
  id: string
  /** Cliente do atendimento: base da sugestão de retorno. */
  clienteId?: string
  /** Horário marcado (HH:mm), para o cabeçalho do celular. */
  time?: string
  /** Itens da comanda com valor (GET fechamento); sem eles a tela mostra só serviço e adicionais por nome. */
  itens?: ClosingItem[]
  client: string
  service: string
  serviceId: string
  price: number
  additions: string[]
  /** Executora do atendimento, quando a tela já sabe (computador): destaca a parte dela na divisão. */
  professional?: { id: string; nome: string }
}

export type ClosingRecoveryAppointment = ClosingAppointment & { status: string }

export type ClosingActor = {
  role: 'gestor' | 'profissional' | 'recepcionista'
  profissionalId?: string | null
}

export type ClosingRule = { id: string; nome: string }
export type ClosingPreviewInput = {
  agendamentoId: string
  formaPagamento: string
  reguaNome?: string
  valorCobrado?: number
  valorGorjeta?: number
  fornecedorPrincipalId?: string
  assistenteId?: string
  taxaAssistente?: number
  /** BR-CLI-009: "Para a próxima vez", gravada em nome da profissional do atendimento. */
  anotacaoTecnica?: string
  /** Adicionais que ficam na comanda (mantidos + acrescentados). Ausente = como está. */
  adicionalIds?: string[]
}
export type ClosingInput = ClosingPreviewInput & {
  expectedPreviewVersion?: string
}

export type ClosingDistribution = {
  salao: number
  profissionais: Array<{ profissionalId: string; valor: number }>
}

export type ClosingProximoRepasse = {
  quando: string
  regra: string
}

/**
 * Prévia projetada por papel (API-CONTRACTS § M4): a gestora recebe `valorServicos` e `distribuicao`;
 * a profissional só `minhaParte`; a recepcionista só os totais. Campo ausente fica `null`, nunca 0.
 */
export type ClosingPreview = {
  agendamentoId: string
  unit: 'BRL'
  valorTotal: number
  descontoAplicado: number
  valorGorjeta: number
  previewVersion: string
  valorServicos: number | null
  distribuicao: ClosingDistribution | null
  minhaParte: number | null
  proximoRepasse?: ClosingProximoRepasse | null
}

export type ClosingCommission = { fatiaA: number; fatiaB: number; fatiaC: number; totalProfissional: number; lucroSalao: number }

/**
 * Recibo projetado por papel. Gestora: CloseResult completo (`gorjeta`, `comissao`, régua, forma).
 * Profissional/recepcionista: `valorGorjeta`, e `minhaParte` só para a profissional. O objeto do servidor
 * é mantido como veio; leia a gorjeta com `receiptTip`.
 */
export type ClosingReceipt = {
  agendamentoId: string
  valorTotal: number
  descontoAplicado: number
  gorjeta?: number
  valorGorjeta?: number
  minhaParte?: number
  status?: string
  valorCheio?: number
  formaPagamento?: string
  reguaUsada?: string
  comissao?: ClosingCommission
  previewVersion?: string
  proximoRepasse?: ClosingProximoRepasse | null
}

const isMoney = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const optionalMoney = (value: unknown) => value === undefined || isMoney(value)
const optionalText = (value: unknown) => value === undefined || typeof value === 'string'

export function receiptTip(receipt: ClosingReceipt): number | null {
  return receipt.gorjeta ?? receipt.valorGorjeta ?? null
}

function decodeProximoRepasse(input: unknown): ClosingProximoRepasse | null | undefined {
  if (input === undefined) return undefined
  if (input === null) return null
  if (!input || typeof input !== 'object') return null
  const r = input as Record<string, unknown>
  if (typeof r.quando !== 'string' || typeof r.regra !== 'string') return null
  return { quando: r.quando, regra: r.regra }
}

export function decodeClosingReceipt(input: unknown): ClosingReceipt {
  if (!input || typeof input !== 'object') throw new Error('invalid receipt')
  const value = input as Record<string, unknown>
  if (typeof value.agendamentoId !== 'string' || !isMoney(value.valorTotal) || !isMoney(value.descontoAplicado)) throw new Error('invalid receipt')
  if (!isMoney(value.gorjeta) && !isMoney(value.valorGorjeta)) throw new Error('invalid receipt')
  if (!['gorjeta', 'valorGorjeta', 'minhaParte', 'valorCheio'].every(key => optionalMoney(value[key]))) throw new Error('invalid receipt')
  if (!['status', 'formaPagamento', 'reguaUsada', 'previewVersion'].every(key => optionalText(value[key]))) throw new Error('invalid receipt')
  if (value.comissao !== undefined) {
    if (!value.comissao || typeof value.comissao !== 'object') throw new Error('invalid receipt')
    const commission = value.comissao as Record<string, unknown>
    if (['fatiaA', 'fatiaB', 'fatiaC', 'totalProfissional', 'lucroSalao'].some(key => !isMoney(commission[key]))) throw new Error('invalid receipt')
  }
  const repasse = decodeProximoRepasse(value.proximoRepasse)
  return {
    ...value,
    ...(repasse !== undefined ? { proximoRepasse: repasse } : {}),
  } as unknown as ClosingReceipt
}

function decodeDistribution(input: unknown): ClosingDistribution | null {
  if (input === undefined || input === null) return null
  if (!input || typeof input !== 'object') throw new Error('invalid preview')
  const dist = input as Record<string, unknown>
  if (!isMoney(dist.salao) || !Array.isArray(dist.profissionais)) throw new Error('invalid preview')
  const profissionais = dist.profissionais.map(item => {
    if (!item || typeof item !== 'object') throw new Error('invalid preview')
    const { profissionalId, valor } = item as { profissionalId?: unknown; valor?: unknown }
    if (typeof profissionalId !== 'string' || !isMoney(valor)) throw new Error('invalid preview')
    return { profissionalId, valor }
  })
  return { salao: dist.salao, profissionais }
}

export function decodeClosingPreview(input: unknown): ClosingPreview {
  if (!input || typeof input !== 'object') throw new Error('invalid preview')
  const value = input as Record<string, unknown>
  if (
    typeof value.agendamentoId !== 'string' ||
    value.unit !== 'BRL' ||
    typeof value.previewVersion !== 'string' ||
    !value.previewVersion.trim() ||
    !['valorGorjeta', 'valorTotal', 'descontoAplicado'].every(key => isMoney(value[key])) ||
    !optionalMoney(value.valorServicos) ||
    !optionalMoney(value.minhaParte)
  ) {
    throw new Error('invalid preview')
  }
  const repasse = decodeProximoRepasse(value.proximoRepasse)
  return {
    agendamentoId: value.agendamentoId,
    unit: 'BRL',
    valorTotal: value.valorTotal as number,
    descontoAplicado: value.descontoAplicado as number,
    valorGorjeta: value.valorGorjeta as number,
    previewVersion: value.previewVersion,
    valorServicos: (value.valorServicos as number | undefined) ?? null,
    distribuicao: decodeDistribution(value.distribuicao),
    minhaParte: (value.minhaParte as number | undefined) ?? null,
    ...(repasse !== undefined ? { proximoRepasse: repasse } : {}),
  }
}

export function decodeClosingRules(input: unknown): ClosingRule[] {
  if (!Array.isArray(input)) throw new Error('invalid rules')
  return input.map(item => {
    if (!item || typeof item !== 'object' || typeof (item as ClosingRule).id !== 'string' || typeof (item as ClosingRule).nome !== 'string') throw new Error('invalid rules')
    return { id: (item as ClosingRule).id, nome: (item as ClosingRule).nome }
  })
}

function decodeItens(input: unknown): ClosingItem[] | undefined {
  if (!Array.isArray(input)) return undefined
  const itens: ClosingItem[] = []
  for (const raw of input) {
    const i = raw as Record<string, unknown> | null
    if (!i || typeof i.id !== 'string' || typeof i.nome !== 'string' || !isMoney(i.valor) || (i.tipo !== 'servico' && i.tipo !== 'adicional')) return undefined
    itens.push({ id: i.id, nome: i.nome, tipo: i.tipo, valor: i.valor })
  }
  return itens
}

export type ClosingReturnSuggestion = { ritmoSemanas: number; horarios: string[]; servicoId: string; profissionalId: string }

export function decodeReturnSuggestion(input: unknown): ClosingReturnSuggestion {
  const v = (input ?? {}) as Record<string, unknown>
  if (!Number.isFinite(v.ritmoSemanas) || !Array.isArray(v.horarios) || v.horarios.some(h => typeof h !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(h)) ||
      typeof v.servicoId !== 'string' || typeof v.profissionalId !== 'string') throw new Error('invalid return suggestion')
  return { ritmoSemanas: v.ritmoSemanas as number, horarios: v.horarios as string[], servicoId: v.servicoId, profissionalId: v.profissionalId }
}

export function decodeClosingRecoveryAppointment(input: unknown): ClosingRecoveryAppointment {
  if (!input || typeof input !== 'object') throw new Error('invalid appointment context')
  const value = input as Record<string, unknown>
  if (typeof value.id !== 'string' || typeof value.client !== 'string' || typeof value.service !== 'string' ||
      typeof value.serviceId !== 'string' || typeof value.price !== 'number' || !Number.isFinite(value.price) ||
      typeof value.status !== 'string' || !Array.isArray(value.additions) || value.additions.some(item => typeof item !== 'string')) {
    throw new Error('invalid appointment context')
  }
  return {
    id: value.id, client: value.client, service: value.service, serviceId: value.serviceId,
    price: value.price, additions: value.additions as string[], status: value.status,
    ...(decodeItens(value.itens) ? { itens: decodeItens(value.itens) } : {}),
  }
}

export function moneyField(value: string): number | undefined {
  if (!value.trim()) return undefined
  const raw = value.trim().replace(/\s/g, '')
  const normalized = raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : raw
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return Number.NaN
  const amount = Number(normalized)
  return Number.isFinite(amount) ? amount : Number.NaN
}
