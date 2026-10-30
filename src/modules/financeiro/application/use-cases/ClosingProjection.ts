import type { ClosePreview } from '../ports/FinanceiroResults'
import type { CloseResult } from '../ports/IFinanceiroRepository'
import type { TenantRole } from '@/shared/http/tenant-context'

export function projectClosingPreview(preview: ClosePreview, role: TenantRole, profissionalId: string | null) {
  if (role === 'gestor') return preview
  const base = { agendamentoId: preview.agendamentoId, unit: 'BRL' as const, valorTotal: preview.valorTotal, descontoAplicado: preview.descontoAplicado, valorGorjeta: preview.valorGorjeta, previewVersion: preview.previewVersion }
  if (role === 'recepcionista') return base
  return { ...base, minhaParte: preview.distribuicao.profissionais.find(p => p.profissionalId === profissionalId)?.valor ?? 0 }
}

export function projectClosingReceipt(receipt: CloseResult & { previewVersion?: string }, role: TenantRole, minhaParte: number | undefined) {
  if (role === 'gestor') {
    const { creditosProfissionais: _creditos, ...publicReceipt } = receipt
    return publicReceipt
  }
  return {
    agendamentoId: receipt.agendamentoId, unit: 'BRL' as const, valorTotal: receipt.valorTotal,
    descontoAplicado: receipt.descontoAplicado, valorGorjeta: receipt.gorjeta,
    ...(role === 'profissional' && minhaParte !== undefined ? { minhaParte } : {}),
    ...(receipt.previewVersion !== undefined ? { previewVersion: receipt.previewVersion } : {}),
  }
}
