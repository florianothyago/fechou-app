'use client'

import { useState, useEffect, useCallback } from 'react'

const STORAGE_KEY = 'fechou-tema'

export function useTema() {
  const [tema, setTemaState] = useState<'day' | 'night'>(() => {
    // Evita hydration mismatch: sempre inicia 'day' no SSR
    if (typeof window === 'undefined') return 'day'
    const salvo = localStorage.getItem(STORAGE_KEY)
    if (salvo === 'night' || salvo === 'day') return salvo
    return document.documentElement.classList.contains('dark') ? 'night' : 'day'
  })

  // Sincroniza a classe 'dark' no <html> e salva no localStorage
  useEffect(() => {
    document.documentElement.classList.toggle('dark', tema === 'night')
    localStorage.setItem(STORAGE_KEY, tema)
  }, [tema])

  const toggleTema = useCallback(() => {
    setTemaState(prev => prev === 'day' ? 'night' : 'day')
  }, [])

  const isDay = tema === 'day'

  return { tema, setTema: setTemaState, toggleTema, isDay }
}