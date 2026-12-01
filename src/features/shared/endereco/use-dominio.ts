'use client'

import { useSyncExternalStore } from 'react'

const semAssinatura = () => () => {}

/** Domínio em que o app está aberto (`salao.exemplo.com.br`). No servidor fica vazio: nenhum domínio é inventado. */
export function useDominio(): string {
  return useSyncExternalStore(
    semAssinatura,
    () => new URL(window.location.origin).host,
    () => '',
  )
}
