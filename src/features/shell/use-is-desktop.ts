'use client'

import { useSyncExternalStore } from 'react'

/** Celular é < 1024 px (spec UI-00.D). Igual ao breakpoint `lg` do Tailwind. */
export const CONSULTA_COMPUTADOR = '(min-width: 1024px)'

function assinar(aviso: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {}
  const lista = window.matchMedia(CONSULTA_COMPUTADOR)
  lista.addEventListener('change', aviso)
  return () => lista.removeEventListener('change', aviso)
}

function lerNavegador(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia(CONSULTA_COMPUTADOR).matches
}

/** `true` em tela de computador. No servidor e antes da hidratação vale `false` (celular). */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(assinar, lerNavegador, () => false)
}
