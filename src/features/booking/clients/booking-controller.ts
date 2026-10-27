import { createReadController } from '@/features/shared/feedback/read-controller'
import type { ReadState } from '@/features/shared/feedback/read-state'
import {
  buildBookingConfirmation,
  loadPublicBookingAvailability,
  loadPublicSalonCatalog,
  type BookingConfirmation,
  type PublicAvailabilityResponse,
  type PublicBookingReceipt,
  type PublicSalonCatalog,
} from './booking-client'

export interface BookingDraft {
  readonly slug: string
  readonly profissionalId: string
  readonly servicoId: string
  readonly upsellIds: readonly string[]
  readonly civilDate: string
  readonly selectedSlot: string
  readonly clienteNome: string
  readonly clienteTelefone: string
}

export interface BookingDraftState {
  readonly draft: BookingDraft
  readonly catalogState: ReadState<PublicSalonCatalog>
  readonly availabilityState: ReadState<PublicAvailabilityResponse>
  readonly confirmation: BookingConfirmation | null
}

export interface BookingDraftController {
  getState(): BookingDraftState
  loadCatalog(preferredProfessionalId?: string | null): Promise<BookingDraftState>
  selectProfessional(profissionalId: string): BookingDraftState
  selectService(servicoId: string): Promise<BookingDraftState>
  toggleUpsell(upsellId: string): Promise<BookingDraftState>
  selectCivilDate(civilDate: string): Promise<BookingDraftState>
  selectSlot(slot: string): BookingDraftState
  updateCustomer(fields: { clienteNome?: string; clienteTelefone?: string }): BookingDraftState
  refreshAvailability(): Promise<BookingDraftState>
  confirmReceipt(receipt: PublicBookingReceipt): BookingDraftState
}

export interface BookingDraftControllerDeps {
  slug: string
  initialCivilDate: string
  loadCatalog?: (slug: string, signal?: AbortSignal) => Promise<PublicSalonCatalog>
  loadAvailability?: (
    params: { slug: string; profissionalId: string; data: string; duracaoServico: number },
    signal?: AbortSignal,
  ) => Promise<PublicAvailabilityResponse>
  onChange?: (state: BookingDraftState) => void
  now?: () => Date
}

export function calculateDraftDurationMinutes(
  catalog: PublicSalonCatalog | null,
  servicoId: string,
  upsellIds: readonly string[],
): number {
  if (!catalog || !servicoId) return 0
  const service = catalog.servicos.find(item => item.id === servicoId)
  if (!service) return 0
  const extraMinutes = upsellIds.reduce((sum, id) => {
    const upsell = service.upsells.find(item => item.id === id)
    return sum + (upsell?.duracaoMinutos ?? 0)
  }, 0)
  return service.duracaoMinutos + extraMinutes
}

export function calculateDraftEstimatePrice(
  catalog: PublicSalonCatalog | null,
  servicoId: string,
  upsellIds: readonly string[],
): number {
  if (!catalog || !servicoId) return 0
  const service = catalog.servicos.find(item => item.id === servicoId)
  if (!service) return 0
  const extraPrice = upsellIds.reduce((sum, id) => {
    const upsell = service.upsells.find(item => item.id === id)
    return sum + (upsell?.preco ?? 0)
  }, 0)
  return service.precoBase + extraPrice
}

/**
 * Controla o rascunho de reserva pública e suas leituras de catálogo e disponibilidade.
 * Garante que mudanças de data, serviço ou adicionais limpem o horário selecionado,
 * cancelem requisições anteriores e descartem respostas fora de ordem.
 */
export function createBookingDraftController(
  deps: BookingDraftControllerDeps,
): BookingDraftController {
  const fetchCatalog = deps.loadCatalog ?? loadPublicSalonCatalog
  const fetchAvailability = deps.loadAvailability ?? loadPublicBookingAvailability

  const catalogRead = createReadController<PublicSalonCatalog>(deps.now)
  let availabilityRead = createReadController<PublicAvailabilityResponse>(deps.now)

  let catalogAbort: AbortController | null = null
  let availabilityAbort: AbortController | null = null
  let availabilitySequence = 0

  let draft: BookingDraft = {
    slug: deps.slug,
    profissionalId: '',
    servicoId: '',
    upsellIds: [],
    civilDate: deps.initialCivilDate,
    selectedSlot: '',
    clienteNome: '',
    clienteTelefone: '',
  }
  let confirmation: BookingConfirmation | null = null

  const getCatalogValue = (): PublicSalonCatalog | null => {
    const s = catalogRead.getState()
    return 'value' in s ? s.value : null
  }

  const snapshot = (): BookingDraftState => ({
    draft,
    catalogState: catalogRead.getState(),
    availabilityState: availabilityRead.getState(),
    confirmation,
  })

  const notify = (): BookingDraftState => {
    const current = snapshot()
    deps.onChange?.(current)
    return current
  }

  const resetAvailabilityForNewSelection = () => {
    availabilitySequence += 1
    availabilityAbort?.abort()
    availabilityAbort = null
    availabilityRead = createReadController<PublicAvailabilityResponse>(deps.now)
    draft = {
      ...draft,
      selectedSlot: '',
    }
  }

  const triggerAvailabilityRefresh = async (): Promise<BookingDraftState> => {
    const catalog = getCatalogValue()
    const duracaoServico = calculateDraftDurationMinutes(
      catalog,
      draft.servicoId,
      draft.upsellIds,
    )
    if (!draft.profissionalId || !draft.servicoId || !draft.civilDate || duracaoServico <= 0) {
      return notify()
    }

    availabilityAbort?.abort()
    const abort = new AbortController()
    availabilityAbort = abort
    const seq = ++availabilitySequence
    const reqId = availabilityRead.begin()
    notify()

    try {
      const response = await fetchAvailability(
        {
          slug: draft.slug,
          profissionalId: draft.profissionalId,
          data: draft.civilDate,
          duracaoServico,
        },
        abort.signal,
      )
      if (seq !== availabilitySequence || abort.signal.aborted) {
        return snapshot()
      }
      availabilityRead.succeed(reqId, response)
      // Se o horário selecionado não consta nos slots retornados, limpa imediatamente
      if (draft.selectedSlot && !response.slots.includes(draft.selectedSlot)) {
        draft = { ...draft, selectedSlot: '' }
      }
    } catch (error) {
      if (seq !== availabilitySequence || abort.signal.aborted) {
        return snapshot()
      }
      availabilityRead.fail(reqId, error)
      draft = { ...draft, selectedSlot: '' }
    }

    return notify()
  }

  return {
    getState: snapshot,

    async loadCatalog(preferredProfessionalId) {
      catalogAbort?.abort()
      const abort = new AbortController()
      catalogAbort = abort
      const reqId = catalogRead.begin()
      notify()

      try {
        const value = await fetchCatalog(draft.slug, abort.signal)
        if (abort.signal.aborted) return snapshot()
        catalogRead.succeed(reqId, value)
        if (
          preferredProfessionalId &&
          value.profissionais.some(p => p.id === preferredProfessionalId)
        ) {
          draft = { ...draft, profissionalId: preferredProfessionalId }
        } else if (!draft.profissionalId && value.profissionais.length === 1) {
          draft = { ...draft, profissionalId: value.profissionais[0].id }
        }
      } catch (error) {
        if (abort.signal.aborted) return snapshot()
        catalogRead.fail(reqId, error)
      }

      return notify()
    },

    selectProfessional(profissionalId) {
      if (profissionalId === draft.profissionalId) return snapshot()
      resetAvailabilityForNewSelection()
      draft = {
        ...draft,
        profissionalId,
      }
      return notify()
    },

    async selectService(servicoId) {
      resetAvailabilityForNewSelection()
      draft = {
        ...draft,
        servicoId,
        upsellIds: [],
      }
      notify()
      return triggerAvailabilityRefresh()
    },

    async toggleUpsell(upsellId) {
      resetAvailabilityForNewSelection()
      const exists = draft.upsellIds.includes(upsellId)
      const nextUpsells = exists
        ? draft.upsellIds.filter(id => id !== upsellId)
        : [...draft.upsellIds, upsellId]
      draft = {
        ...draft,
        upsellIds: nextUpsells,
      }
      notify()
      return triggerAvailabilityRefresh()
    },

    async selectCivilDate(civilDate) {
      resetAvailabilityForNewSelection()
      draft = {
        ...draft,
        civilDate,
      }
      notify()
      return triggerAvailabilityRefresh()
    },

    selectSlot(slot) {
      const avail = availabilityRead.getState()
      const availableSlots = 'value' in avail ? avail.value.slots : []
      if (!availableSlots.includes(slot)) {
        return snapshot()
      }
      draft = {
        ...draft,
        selectedSlot: slot,
      }
      return notify()
    },

    updateCustomer(fields) {
      draft = {
        ...draft,
        clienteNome: fields.clienteNome ?? draft.clienteNome,
        clienteTelefone: fields.clienteTelefone ?? draft.clienteTelefone,
      }
      return notify()
    },

    refreshAvailability: triggerAvailabilityRefresh,

    confirmReceipt(receipt) {
      confirmation = buildBookingConfirmation(draft.slug, receipt)
      return notify()
    },
  }
}
