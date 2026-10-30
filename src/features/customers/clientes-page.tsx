'use client'

import * as React from 'react'
import { useShellMe } from '@/features/shell/shell-session'
import { useIsDesktop } from '@/features/shell/use-is-desktop'
import { ClientesComputador } from './components/clientes-computador'
import { ClientesCelular } from './components/clientes-celular'

export function ClientesPage() {
  const { data: me } = useShellMe()
  const computador = useIsDesktop()

  if (!me) return null

  return (
    <main data-slot="clientes" className="w-full min-h-dvh px-7 py-5 pb-16">
      {computador ? (
        <ClientesComputador salaoId={me.salonId} papel={me.papel} userName={me.nome} />
      ) : (
        <ClientesCelular salaoId={me.salonId} papel={me.papel} />
      )}
    </main>
  )
}
