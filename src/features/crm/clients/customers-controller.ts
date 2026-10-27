import { createReadController } from '@/features/shared/feedback/read-controller'
import type { ReadState } from '@/features/shared/feedback/read-state'
import {
  describeCustomerMutationError,
  loadCrmCustomers,
  saveCrmCustomer,
  type CrmCustomerDTO,
  type SaveCustomerInput,
} from './crm-client'

export interface CustomerFormDraft {
  readonly id?: string
  readonly nome: string
  readonly telefone: string
  readonly optOutComunicacao: boolean
}

export interface CustomersControllerState {
  readonly listState: ReadState<CrmCustomerDTO[]>
  readonly searchQuery: string
  readonly formOpen: boolean
  readonly formDraft: CustomerFormDraft
  readonly saving: boolean
  readonly formError: string | null
  readonly lastSavedCustomer: CrmCustomerDTO | null
  readonly statusBanner: string | null
}

export interface CustomersController {
  getState(): CustomersControllerState
  refreshList(): Promise<CustomersControllerState>
  setSearchQuery(query: string): CustomersControllerState
  openCreateForm(): CustomersControllerState
  openEditForm(customer: CrmCustomerDTO): CustomersControllerState
  closeForm(): CustomersControllerState
  updateDraft(fields: Partial<CustomerFormDraft>): CustomersControllerState
  submitForm(): Promise<CustomersControllerState>
  dismissBanner(): CustomersControllerState
}

export interface CustomersControllerDeps {
  fetchCustomers?: (signal?: AbortSignal) => Promise<CrmCustomerDTO[]>
  saveCustomer?: (input: SaveCustomerInput, signal?: AbortSignal) => Promise<CrmCustomerDTO>
  onChange?: (state: CustomersControllerState) => void
  now?: () => Date
}

const emptyDraft: CustomerFormDraft = {
  nome: '',
  telefone: '',
  optOutComunicacao: false,
}

/**
 * Controla leitura e cadastro/edição de clientes.
 * Em falha 400/401/500/offline, preserva o formulário aberto com os dados digitados
 * e exibe feedback persistente sem usar timers que apaguem a confirmação.
 */
export function createCustomersController(
  deps: CustomersControllerDeps = {},
): CustomersController {
  const fetchCustomers = deps.fetchCustomers ?? loadCrmCustomers
  const saveCustomer = deps.saveCustomer ?? saveCrmCustomer

  const listRead = createReadController<CrmCustomerDTO[]>(deps.now)
  let listAbort: AbortController | null = null
  let listSeq = 0

  let searchQuery = ''
  let formOpen = false
  let formDraft: CustomerFormDraft = { ...emptyDraft }
  let saving = false
  let formError: string | null = null
  let lastSavedCustomer: CrmCustomerDTO | null = null
  let statusBanner: string | null = null

  const snapshot = (): CustomersControllerState => ({
    listState: listRead.getState(),
    searchQuery,
    formOpen,
    formDraft,
    saving,
    formError,
    lastSavedCustomer,
    statusBanner,
  })

  const notify = (): CustomersControllerState => {
    const next = snapshot()
    deps.onChange?.(next)
    return next
  }

  const refreshList = async (): Promise<CustomersControllerState> => {
    listAbort?.abort()
    const abort = new AbortController()
    listAbort = abort
    const seq = ++listSeq
    const reqId = listRead.begin()
    notify()

    try {
      const customers = await fetchCustomers(abort.signal)
      if (seq !== listSeq || abort.signal.aborted) return snapshot()
      listRead.succeed(reqId, customers)
    } catch (error) {
      if (seq !== listSeq || abort.signal.aborted) return snapshot()
      listRead.fail(reqId, error)
    }

    return notify()
  }

  return {
    getState: snapshot,
    refreshList,

    setSearchQuery(query) {
      searchQuery = query
      return notify()
    },

    openCreateForm() {
      formOpen = true
      formDraft = { ...emptyDraft }
      formError = null
      return notify()
    },

    openEditForm(customer) {
      formOpen = true
      formDraft = {
        id: customer.id,
        nome: customer.nome,
        telefone: customer.telefone,
        optOutComunicacao: customer.optOutComunicacao,
      }
      formError = null
      return notify()
    },

    closeForm() {
      if (saving) return snapshot()
      formOpen = false
      formError = null
      return notify()
    },

    updateDraft(fields) {
      formError = null
      formDraft = {
        ...formDraft,
        ...fields,
      }
      return notify()
    },

    async submitForm() {
      if (saving) return snapshot()
      if (!formDraft.nome.trim()) {
        formError = 'Informe o nome completo da cliente.'
        return notify()
      }

      saving = true
      formError = null
      statusBanner = null
      notify()

      try {
        const saved = await saveCustomer({
          id: formDraft.id,
          nome: formDraft.nome,
          telefone: formDraft.telefone,
          optOutComunicacao: formDraft.optOutComunicacao,
        })
        saving = false
        formOpen = false
        formDraft = { ...emptyDraft }
        lastSavedCustomer = saved
        statusBanner = `Cliente "${saved.nome}" salvo com sucesso.`
        notify()
        await refreshList()
        return snapshot()
      } catch (error) {
        saving = false
        // Mantém formOpen = true e formDraft intacto para correção/nova tentativa
        formError = describeCustomerMutationError(error)
        return notify()
      }
    },

    dismissBanner() {
      statusBanner = null
      return notify()
    },
  }
}
