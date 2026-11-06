'use client'

import * as React from 'react'
import { LogOut } from 'lucide-react'

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { focusRing } from '@/components/v3/focus'
import { clearSessionCommands } from '@/features/shared/commands/session-command-storage'
import { HttpError, requestJson } from '@/features/shared/http/request-json'
import { cn } from '@/lib/utils'
import type { Role } from '@/lib/authz'

export const ROTULO_DO_PAPEL: Readonly<Record<Role, string>> = {
  gestor: 'gestora',
  recepcionista: 'recepção',
  profissional: 'profissional',
}

function inicial(nome: string): string {
  return nome.trim().charAt(0).toUpperCase() || 'F'
}

interface AccountMenuProps {
  userId: string
  salaoId: string
  nome: string
  papel: Role
  /** Lado em que o menu abre. Na barra lateral abre à direita dela; no topo do celular, embaixo. */
  side?: 'bottom' | 'right'
  /** Mostra "nome · papel" ao lado do avatar (barra lateral expandida). */
  comRotulo?: boolean
  className?: string
}

/**
 * Avatar da conta com o menu "Sair". A saída morava só no `ConfigDrawer`, aberto pelo botão "Config" da barra antiga;
 * como essa barra saiu, o avatar é agora o caminho de saída em todos os papéis e telas com moldura.
 * Funciona por toque (nada depende de hover) e fecha com Esc.
 */
export function AccountMenu({ userId, salaoId, nome, papel, side = 'bottom', comRotulo = false, className }: AccountMenuProps) {
  const [aberto, setAberto] = React.useState(false)
  const [saindo, setSaindo] = React.useState(false)
  const [erro, setErro] = React.useState<string | null>(null)

  async function sair() {
    if (saindo) return
    setSaindo(true)
    setErro(null)
    try {
      await requestJson(
        '/api/auth/logout',
        (valor) => {
          if (!valor || typeof valor !== 'object' || (valor as { ok?: unknown }).ok !== true) throw new Error('Resposta de saída inválida')
          return true
        },
        { method: 'POST' },
      )
      try {
        clearSessionCommands({ salonId: salaoId, userId })
      } finally {
        // Recarregar descarta caches em memória da sessão encerrada.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = '/login'
      }
    } catch (e) {
      setErro(e instanceof HttpError ? e.message : 'Não foi possível concluir a saída. Tente novamente.')
      setSaindo(false)
    }
  }

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Conta de ${nome}, ${ROTULO_DO_PAPEL[papel]}`}
          aria-haspopup="dialog"
          data-slot="shell-account"
          className={cn(
            'flex h-11 min-w-11 items-center gap-3 rounded-full px-2 whitespace-nowrap text-ink-2 transition-transform active:scale-[.97] motion-reduce:transition-none',
            focusRing,
            className,
          )}
        >
          <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-purple-100 text-xs font-semibold text-purple-d">
            {inicial(nome)}
          </span>
          {comRotulo ? (
            <span
              aria-hidden="true"
              className="text-[12.5px] font-medium opacity-0 transition-opacity duration-200 group-focus-within/lateral:opacity-100 group-hover/lateral:opacity-100 motion-reduce:transition-none"
            >
              {nome} · {ROTULO_DO_PAPEL[papel]}
            </span>
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent
        side={side}
        align="end"
        sideOffset={12}
        aria-label="Conta"
        className="w-[min(260px,calc(100vw-2rem))] rounded-[22px] border-0 bg-tile p-4 shadow-float ring-1 ring-inset ring-ink/7"
      >
        <p className="text-[13.5px] font-semibold text-ink">{nome}</p>
        <p className="mb-3 text-xs text-ink-2">{ROTULO_DO_PAPEL[papel]}</p>
        {erro ? (
          <p role="alert" className="mb-2 text-xs text-coral-d">
            {erro}
          </p>
        ) : null}
        <button
          type="button"
          onClick={() => void sair()}
          disabled={saindo}
          className={cn(
            'flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-tile-2 text-[14px] font-semibold text-ink disabled:opacity-60',
            focusRing,
          )}
        >
          <LogOut className="size-4" aria-hidden="true" />
          {saindo ? 'Saindo…' : 'Sair da conta'}
        </button>
      </PopoverContent>
    </Popover>
  )
}
