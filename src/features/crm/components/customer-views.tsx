'use client'

import { CheckCircle2, Loader2, Phone, Plus, Search, Users, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import type { ReadState } from '@/features/shared/feedback/read-state'
import type { CrmCustomerDTO } from '../clients/crm-client'
import type { CustomerFormDraft } from '../clients/customers-controller'

export interface CustomerFormProps {
  draft: CustomerFormDraft
  saving?: boolean
  error?: string | null
  isDay?: boolean
  onChange: (fields: Partial<CustomerFormDraft>) => void
  onSubmit: () => unknown
  onCancel: () => void
}

export function CustomerForm({
  draft,
  saving = false,
  error = null,
  isDay = true,
  onChange,
  onSubmit,
  onCancel,
}: CustomerFormProps) {
  const cardBg = isDay ? 'bg-white' : 'bg-[#252830]'
  const inputClass = `w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition-colors ${
    isDay
      ? 'bg-white border-gray-200 text-gray-900 focus:border-[#907AD6]'
      : 'bg-white/5 border-white/10 text-white focus:border-[#907AD6]'
  }`
  const accentBg = isDay ? 'bg-[#F28482]' : 'bg-[#264653]'

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    void onSubmit()
  }

  return (
    <Card className={`border-0 shadow-sm ${cardBg} overflow-hidden`}>
      <CardContent className="p-4">
        <form onSubmit={handleSubmit} className="space-y-3" noValidate>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-[#907AD6]" />
              <span className={`text-sm font-semibold ${isDay ? 'text-gray-900' : 'text-white'}`}>
                {draft.id ? 'Editar Cliente' : 'Novo Cliente'}
              </span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Fechar formulário"
              disabled={saving}
              onClick={onCancel}
              className={`h-8 w-8 ${isDay ? 'hover:bg-gray-100' : 'hover:bg-white/10'}`}
            >
              <X className={`h-4 w-4 ${isDay ? 'text-gray-400' : 'text-gray-500'}`} />
            </Button>
          </div>

          {error && (
            <div
              role="alert"
              aria-live="assertive"
              className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="customer-name" className="text-xs font-semibold text-gray-500 mb-1 block">
              Nome completo *
            </label>
            <input
              id="customer-name"
              type="text"
              placeholder="Nome completo *"
              value={draft.nome}
              disabled={saving}
              onChange={e => onChange({ nome: e.target.value })}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="customer-phone" className="text-xs font-semibold text-gray-500 mb-1 block">
              WhatsApp (opcional)
            </label>
            <input
              id="customer-phone"
              type="tel"
              placeholder="WhatsApp (opcional)"
              value={draft.telefone}
              disabled={saving}
              onChange={e => onChange({ telefone: e.target.value })}
              className={inputClass}
            />
          </div>

          <Button
            type="submit"
            disabled={!draft.nome.trim() || saving}
            className={`w-full h-10 text-sm font-medium text-white border-0 rounded-xl ${accentBg} hover:opacity-90 disabled:opacity-50`}
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Salvando...
              </>
            ) : (
              'Cadastrar Cliente'
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

export interface CustomerListViewProps {
  listState: ReadState<CrmCustomerDTO[]>
  searchQuery: string
  formOpen: boolean
  formDraft: CustomerFormDraft
  saving?: boolean
  formError?: string | null
  statusBanner?: string | null
  isDay?: boolean
  onSearchChange: (query: string) => void
  onOpenNew: () => void
  onCloseForm: () => void
  onUpdateDraft: (fields: Partial<CustomerFormDraft>) => void
  onSubmitForm: () => unknown
  onRetryList: () => void
  onDismissBanner?: () => void
}

export function CustomerListView({
  listState,
  searchQuery,
  formOpen,
  formDraft,
  saving = false,
  formError = null,
  statusBanner = null,
  isDay = true,
  onSearchChange,
  onOpenNew,
  onCloseForm,
  onUpdateDraft,
  onSubmitForm,
  onRetryList,
  onDismissBanner,
}: CustomerListViewProps) {
  const cardBg = isDay ? 'bg-white' : 'bg-[#252830]'
  const inputClass = `w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition-colors ${
    isDay
      ? 'bg-white border-gray-200 text-gray-900 focus:border-[#907AD6]'
      : 'bg-white/5 border-white/10 text-white focus:border-[#907AD6]'
  }`
  const accentBg = isDay ? 'bg-[#F28482]' : 'bg-[#264653]'

  const customers = 'value' in listState ? listState.value : null
  const listError =
    listState.status === 'error' || listState.status === 'stale'
      ? listState.error.message || 'Não foi possível carregar os clientes.'
      : null

  const filtered = customers
    ? searchQuery.trim()
      ? customers.filter(item =>
          item.nome.toLowerCase().includes(searchQuery.trim().toLowerCase()),
        )
      : customers
    : []

  return (
    <div className="space-y-4">
      {statusBanner && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
            {statusBanner}
          </span>
          {onDismissBanner && (
            <button
              type="button"
              onClick={onDismissBanner}
              className="text-xs underline font-medium"
            >
              Fechar
            </button>
          )}
        </div>
      )}

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search
            className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${
              isDay ? 'text-gray-400' : 'text-gray-500'
            }`}
          />
          <input
            type="text"
            aria-label="Buscar por nome"
            placeholder="Buscar por nome..."
            value={searchQuery}
            onChange={e => onSearchChange(e.target.value)}
            className={`${inputClass} pl-9`}
          />
        </div>
        <Button
          type="button"
          onClick={onOpenNew}
          className={`h-10 px-4 text-sm font-medium text-white border-0 rounded-xl ${accentBg} hover:opacity-90 shrink-0`}
        >
          <Plus className="h-4 w-4 mr-1.5" />
          <span>Novo</span>
        </Button>
      </div>

      {formOpen && (
        <CustomerForm
          draft={formDraft}
          saving={saving}
          error={formError}
          isDay={isDay}
          onChange={onUpdateDraft}
          onSubmit={onSubmitForm}
          onCancel={onCloseForm}
        />
      )}

      {listError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"
        >
          {listError}{' '}
          {customers && 'Exibindo a última lista carregada. '}
          <button type="button" onClick={onRetryList} className="underline font-semibold">
            Tentar novamente
          </button>
        </div>
      )}

      {!customers ? (
        listState.status === 'loading' || listState.status === 'idle' ? (
          <div role="status" className="flex items-center justify-center gap-2 py-8 text-sm">
            <Loader2 className="h-5 w-5 animate-spin text-[#907AD6]" />
            <span>Carregando clientes…</span>
          </div>
        ) : (
          <p role="status" className="py-8 text-center text-sm text-gray-500">
            Lista de clientes indisponível. Atualize para visualizar os cadastros.
          </p>
        )
      ) : filtered.length > 0 ? (
        <div className="space-y-2">
          {filtered.map(customer => (
            <Card key={customer.id} className={`border-0 shadow-sm ${cardBg} overflow-hidden`}>
              <CardContent className="p-3 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0 bg-gradient-to-br from-[#907AD6] to-[#B5838D]">
                  {customer.nome.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-semibold truncate ${isDay ? 'text-gray-900' : 'text-white'}`}>
                    {customer.nome}
                  </p>
                  {customer.telefone ? (
                    <div className="flex items-center gap-1 mt-0.5">
                      <Phone className="h-3 w-3 text-gray-400" />
                      <p className="text-xs text-gray-500">{customer.telefone}</p>
                    </div>
                  ) : (
                    <p className="text-xs mt-0.5 text-gray-400">Sem telefone</p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : searchQuery.trim() ? (
        <div className="text-center py-10">
          <p className="text-sm font-medium text-gray-500">
            Nenhum cliente encontrado para &quot;{searchQuery}&quot;
          </p>
        </div>
      ) : (
        <div className="text-center py-10">
          <Users className="h-10 w-10 mx-auto mb-3 text-gray-300" />
          <p className="text-sm font-medium text-gray-500">Nenhum cliente cadastrado</p>
        </div>
      )}
    </div>
  )
}
