'use client'

import { Check, Clock, Loader2, Scissors, Sparkles, User } from 'lucide-react'
import type { ReadState } from '@/features/shared/feedback/read-state'
import type {
  BookingConfirmation,
  PublicAvailabilityResponse,
  PublicProfessionalDTO,
  PublicServiceDTO,
} from '../clients/booking-client'

const fmt = (value: number) =>
  value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export interface BookingProfessionalListProps {
  professionals: readonly PublicProfessionalDTO[]
  selectedId: string
  highlightedId?: string | null
  onSelect: (id: string) => void
}

export function BookingProfessionalList({
  professionals,
  selectedId,
  highlightedId = null,
  onSelect,
}: BookingProfessionalListProps) {
  if (professionals.length === 0) {
    return (
      <p role="status" className="py-6 text-center text-sm text-gray-500">
        Nenhum profissional disponível para agendamento online no momento.
      </p>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <User className="h-4 w-4 text-[#907AD6]" />
        <h2 className="text-sm font-semibold text-gray-700">Escolha o Profissional</h2>
      </div>
      <div className="space-y-2">
        {professionals.map(prof => {
          const isSelected = selectedId === prof.id
          const isHighlighted = highlightedId === prof.id
          return (
            <button
              key={prof.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelect(prof.id)}
              className={`w-full flex items-center gap-3 p-4 rounded-2xl border-2 transition-all text-left ${
                isSelected
                  ? 'border-[#907AD6] bg-[#907AD6]/5 shadow-xs'
                  : 'border-gray-100 bg-white hover:border-[#907AD6]/40'
              }`}
            >
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#907AD6] to-[#B5838D] flex items-center justify-center text-white font-bold text-sm">
                {prof.nome.charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-sm font-semibold text-gray-800 flex items-center gap-1.5">
                  {prof.nome}
                  {isHighlighted && (
                    <span className="text-[10px] bg-[#907AD6]/15 text-[#907AD6] px-2 py-0.5 rounded-full font-bold">
                      Link Recomendado
                    </span>
                  )}
                </span>
              </div>
              <Check
                className={`h-4 w-4 ml-auto ${
                  isSelected ? 'text-[#907AD6]' : 'text-transparent'
                }`}
              />
            </button>
          )
        })}
      </div>
    </div>
  )
}

export interface BookingServicePickerProps {
  services: readonly PublicServiceDTO[]
  selectedServiceId: string
  selectedUpsellIds: readonly string[]
  onSelectService: (serviceId: string) => void
  onToggleUpsell: (upsellId: string) => void
}

export function BookingServicePicker({
  services,
  selectedServiceId,
  selectedUpsellIds,
  onSelectService,
  onToggleUpsell,
}: BookingServicePickerProps) {
  if (services.length === 0) {
    return (
      <p role="status" className="py-6 text-center text-sm text-gray-500">
        Nenhum serviço disponível para agendamento online.
      </p>
    )
  }

  const selectedService = services.find(item => item.id === selectedServiceId)

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Scissors className="h-4 w-4 text-[#907AD6]" />
          <h2 className="text-sm font-semibold text-gray-700">Servico</h2>
        </div>
        {services.map(service => {
          const isSelected = selectedServiceId === service.id
          return (
            <button
              key={service.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectService(service.id)}
              className={`w-full flex items-center gap-3 p-3.5 rounded-2xl border-2 transition-all text-left ${
                isSelected
                  ? 'border-[#907AD6] bg-[#907AD6]/5'
                  : 'border-gray-100 bg-white hover:border-[#907AD6]/40'
              }`}
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-800">{service.nome}</p>
                <p className="text-xs text-gray-400">{service.duracaoMinutos}min</p>
              </div>
              <span className="text-sm font-bold text-gray-800">{fmt(service.precoBase)}</span>
            </button>
          )
        })}
      </div>

      {selectedService && selectedService.upsells.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#F28482]" />
            <h3 className="text-sm font-semibold text-gray-700">Adicionais</h3>
          </div>
          {selectedService.upsells.map(upsell => {
            const checked = selectedUpsellIds.includes(upsell.id)
            return (
              <label
                key={upsell.id}
                className={`flex items-center gap-3 p-3 rounded-2xl border-2 cursor-pointer transition-all ${
                  checked
                    ? 'border-[#907AD6] bg-[#907AD6]/5'
                    : 'border-gray-100 bg-white hover:border-[#907AD6]/40'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleUpsell(upsell.id)}
                  className="rounded accent-[#907AD6]"
                />
                <span className="flex-1 text-sm text-gray-700">{upsell.nome}</span>
                <span className="text-xs text-gray-400">+{upsell.duracaoMinutos}min</span>
                <span className="text-sm font-medium text-gray-800">{fmt(upsell.preco)}</span>
              </label>
            )
          })}
        </div>
      )}
    </div>
  )
}

export interface BookingSlotsGridProps {
  availabilityState: ReadState<PublicAvailabilityResponse>
  selectedSlot: string
  durationMinutes?: number
  onSelectSlot: (slot: string) => void
  onRetry: () => void
}

export function BookingSlotsGrid({
  availabilityState,
  selectedSlot,
  durationMinutes = 0,
  onSelectSlot,
  onRetry,
}: BookingSlotsGridProps) {
  const value = 'value' in availabilityState ? availabilityState.value : null
  const errorMessage =
    availabilityState.status === 'error' || availabilityState.status === 'stale'
      ? availabilityState.error.message || 'Não foi possível carregar os horários.'
      : null

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Clock className="h-4 w-4 text-[#907AD6]" />
        <h2 className="text-sm font-semibold text-gray-700">Horarios Disponiveis</h2>
        {durationMinutes > 0 && (
          <span className="text-xs text-gray-400 ml-auto">{durationMinutes}min</span>
        )}
      </div>

      {errorMessage && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
          {errorMessage}{' '}
          <button type="button" onClick={onRetry} className="underline font-semibold">
            Tentar novamente
          </button>
        </div>
      )}

      {!value ? (
        availabilityState.status === 'loading' || availabilityState.status === 'idle' ? (
          <div role="status" className="flex items-center justify-center gap-2 py-6 text-sm text-gray-500">
            <Loader2 className="h-4 w-4 animate-spin text-[#907AD6]" />
            <span>Consultando horários disponíveis…</span>
          </div>
        ) : (
          <p role="status" className="py-4 text-center text-xs text-gray-500">
            Horários indisponíveis no momento. Atualize para tentar novamente.
          </p>
        )
      ) : value.slots.length === 0 ? (
        <p role="status" className="py-6 text-center text-sm text-gray-500">
          Nenhum horário livre para esta data e serviço. Escolha outro dia.
        </p>
      ) : (
        <div className="grid grid-cols-4 gap-2">
          {value.slots.map(slot => {
            const isSelected = selectedSlot === slot
            return (
              <button
                key={slot}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectSlot(slot)}
                className={`py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isSelected
                    ? 'bg-[#907AD6] text-white'
                    : 'bg-white border-2 border-gray-100 text-gray-700 hover:border-[#907AD6]/40'
                }`}
              >
                {slot}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export interface BookingConfirmationCardProps {
  salonName: string
  civilDate: string
  confirmation: BookingConfirmation
}

export function BookingConfirmationCard({
  salonName,
  civilDate,
  confirmation,
}: BookingConfirmationCardProps) {
  return (
    <div className="text-center max-w-sm bg-white p-6 rounded-3xl shadow-sm border border-gray-100 space-y-3">
      <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto">
        <Check className="h-8 w-8 text-green-600" />
      </div>
      <h2 className="text-xl font-bold text-gray-900">Agendamento Confirmado!</h2>
      <p className="text-gray-600 text-sm">{salonName}</p>
      <p className="text-sm text-gray-700 font-medium">
        {civilDate} às {confirmation.horario} ({confirmation.duracaoTotal}min)
      </p>
      <div className="p-3 rounded-2xl bg-[#907AD6]/10 text-[#907AD6] text-sm font-semibold">
        {confirmation.servico} com {confirmation.profissional}
        {confirmation.upsells.length > 0 && ` + ${confirmation.upsells.join(', ')}`}
      </div>
      <p className="text-xs text-gray-600">
        Valor previsto: <strong>{fmt(confirmation.preco)}</strong>
      </p>
      {confirmation.managementPath && (
        <div className="pt-2 border-t border-gray-100">
          <a
            href={confirmation.managementPath}
            rel="noreferrer"
            className="inline-block w-full py-2.5 px-4 rounded-xl bg-gray-900 text-white text-xs font-semibold hover:opacity-90"
          >
            Gerenciar ou remarcar minha reserva
          </a>
        </div>
      )}
    </div>
  )
}
