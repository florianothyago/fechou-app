import { CommandIntentStore, type CommandScope, type StoragePort } from './command-intent'

/** Adaptador fino: não toca `window` até ser instanciado no browser. */
export function createSessionCommandStorage(): StoragePort {
  if (typeof window === 'undefined') throw new Error('Session command storage is only available in the browser.')
  return window.sessionStorage
}

let browserStore: CommandIntentStore | null = null
export function getSessionCommandStore(): CommandIntentStore {
  if (!browserStore) browserStore = new CommandIntentStore(createSessionCommandStorage())
  return browserStore
}

/** Limpa somente comandos locais do usuário e salão informados. Recibos do servidor não são alterados. */
export function clearSessionCommands(scope: CommandScope): void {
  getSessionCommandStore().clearScope(scope)
}
