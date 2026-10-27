import { createReadController } from '@/features/shared/feedback/read-controller'
import type { ReadState } from '@/features/shared/feedback/read-state'
import { loadBalances, loadHistory } from './financial-client'
import type { FinancialHistory, BalanceItem } from './financial-client'

export type FinancePeriod = 'semana' | 'mes' | 'ano'
export type FinanceBalances = { profissionais: BalanceItem[]; totalGeral: number }
export type FinanceReadBlock<T> = { state: ReadState<T>; refresh(): Promise<void>; cancel(): void }

/** Confirma que os saldos pós-repasse foram lidos; erro mantém o recibo confirmado sem reabrir o pagamento. */
export async function refreshBalancesAfterPayment(read: FinanceReadBlock<FinanceBalances>): Promise<void> {
  await read.refresh()
  if (read.state.status === 'error' || read.state.status === 'stale') throw read.state.error
}

/** Monta leituras independentes; cada bloco conserva seu próprio último valor confirmado. */
export function createFinanceReadController<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  onChange: (state: ReadState<T>) => void,
  now?: () => Date,
): FinanceReadBlock<T> {
  const controller = createReadController<T>(now)
  let requestId = 0
  let active: AbortController | null = null
  const refresh = async () => {
    active?.abort()
    const abort = new AbortController()
    active = abort
    const id = controller.begin()
    requestId = id
    onChange(controller.getState())
    try {
      const value = await fetcher(abort.signal)
      if (id !== requestId || abort.signal.aborted) return
      controller.succeed(id, value)
    } catch (error) {
      if (id !== requestId || abort.signal.aborted) return
      controller.fail(id, error)
    }
    if (id === requestId) onChange(controller.getState())
  }
  return { get state() { return controller.getState() }, refresh, cancel: () => { requestId++; active?.abort(); active = null } }
}

export const financeFetchers = {
  balances: (signal: AbortSignal) => loadBalances(signal),
  history: (period: FinancePeriod, signal: AbortSignal) => loadHistory(period, signal),
}
export type { FinancialHistory }
