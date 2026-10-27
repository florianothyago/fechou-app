export type ClosingAppointment = {
  id: string
  client: string
  service: string
  serviceId: string
  price: number
  additions: string[]
}

export type ClosingRecoveryAppointment = ClosingAppointment & { status: string }

export type ClosingActor = {
  role: 'gestor' | 'profissional'
  profissionalId?: string | null
}

export type ClosingRule = { id: string; nome: string }
export type ClosingInput = {
  agendamentoId: string
  formaPagamento: string
  reguaNome?: string
  valorCobrado?: number
  valorGorjeta?: number
  fornecedorPrincipalId?: string
  assistenteId?: string
  taxaAssistente?: number
}

export type ClosingReceipt = {
  agendamentoId: string
  status: string
  valorTotal: number
  valorCheio: number
  descontoAplicado: number
  gorjeta: number
  formaPagamento: string
  reguaUsada: string
  comissao: { fatiaA: number; fatiaB: number; fatiaC: number; totalProfissional: number; lucroSalao: number }
}

export function decodeClosingReceipt(input: unknown): ClosingReceipt {
  if (!input || typeof input !== 'object') throw new Error('invalid receipt')
  const value = input as Record<string, unknown>
  const money = ['valorTotal', 'valorCheio', 'descontoAplicado', 'gorjeta']
  if (typeof value.agendamentoId !== 'string' || typeof value.status !== 'string' ||
      typeof value.formaPagamento !== 'string' || typeof value.reguaUsada !== 'string' ||
      money.some(key => typeof value[key] !== 'number' || !Number.isFinite(value[key]))) throw new Error('invalid receipt')
  if (!value.comissao || typeof value.comissao !== 'object') throw new Error('invalid receipt')
  const commission = value.comissao as Record<string, unknown>
  if (['fatiaA', 'fatiaB', 'fatiaC', 'totalProfissional', 'lucroSalao'].some(key => typeof commission[key] !== 'number' || !Number.isFinite(commission[key]))) throw new Error('invalid receipt')
  return value as unknown as ClosingReceipt
}

export function decodeClosingRules(input: unknown): ClosingRule[] {
  if (!Array.isArray(input)) throw new Error('invalid rules')
  return input.map(item => {
    if (!item || typeof item !== 'object' || typeof (item as ClosingRule).id !== 'string' || typeof (item as ClosingRule).nome !== 'string') throw new Error('invalid rules')
    return { id: (item as ClosingRule).id, nome: (item as ClosingRule).nome }
  })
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
