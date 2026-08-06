'use client'

import { AlertCircle, Inbox, Loader2, RefreshCw } from 'lucide-react'
import { normalizarAgendamentoStatus } from '@/lib/agendamento-status'

export interface AgendamentoProfissional {
  id: string
  horario: string
  data: string
  cliente: string
  clienteTelefone: string
  servico: string
  servicoId: string
  preco: number
  status: string
  observacoes?: string | null
  duracaoMinutos?: number
  adicionais: { id: string; nome: string; preco: number }[]
}

export function PortalState({
  kind,
  title,
  description,
  onRetry,
}: {
  kind: 'loading' | 'error' | 'empty'
  title?: string
  description?: string
  onRetry?: () => void
}) {
  const Icon = kind === 'loading' ? Loader2 : kind === 'error' ? AlertCircle : Inbox
  return (
    <div className="flex min-h-56 flex-col items-center justify-center px-4 py-12 text-center" role={kind === 'error' ? 'alert' : 'status'} aria-live="polite">
      <Icon className={`h-8 w-8 ${kind === 'loading' ? 'animate-spin text-[#C75B61]' : kind === 'error' ? 'text-red-500' : 'text-gray-300'}`} aria-hidden="true" />
      <p className="mt-3 text-sm font-semibold text-gray-700">{title ?? (kind === 'loading' ? 'Carregando' : kind === 'error' ? 'Nao foi possivel carregar' : 'Nenhum resultado')}</p>
      {description && <p className="mt-1 max-w-sm text-xs leading-5 text-gray-500">{description}</p>}
      {kind === 'error' && onRetry && (
        <button type="button" onClick={onRetry} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-md border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C75B61]">
          <RefreshCw className="h-4 w-4" aria-hidden="true" /> Tentar novamente
        </button>
      )}
    </div>
  )
}

export function StatusBadge({ status }: { status: string }) {
  const normalized = normalizarAgendamentoStatus(status)
  const styles: Record<string, { className: string; label: string }> = {
    agendado: { className: 'bg-blue-50 text-blue-700', label: 'Agendado' },
    confirmado: { className: 'bg-green-50 text-green-700', label: 'Confirmado' },
    em_andamento: { className: 'bg-amber-50 text-amber-700', label: 'Em andamento' },
    finalizado: { className: 'bg-gray-100 text-gray-700', label: 'Finalizado' },
    cancelado: { className: 'bg-red-50 text-red-700', label: 'Cancelado' },
    nao_compareceu: { className: 'bg-orange-50 text-orange-700', label: 'Nao compareceu' },
    bloqueado: { className: 'bg-purple-50 text-purple-700 border border-purple-200', label: 'Bloqueado' },
    bloqueio: { className: 'bg-purple-50 text-purple-700 border border-purple-200', label: 'Bloqueado' },
  }
  const item = styles[normalized] ?? { className: 'bg-gray-100 text-gray-700', label: normalized }
  return <span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${item.className}`}>{item.label}</span>
}

export const formatarMoeda = (valor: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor)
