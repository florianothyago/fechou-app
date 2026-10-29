'use client'

import * as React from 'react'

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from '@/components/ui/command'
import { useRestoreFocus } from './use-restore-focus'

export interface CommandSearchItem {
  id: string
  label: string
  /** Texto à direita (ex.: horário, atalho). */
  hint?: string
  icon?: React.ReactNode
  /** Termos extras que também casam com a busca. */
  keywords?: string[]
  onSelect: () => void
}

export interface CommandSearchGroup {
  heading: string
  items: CommandSearchItem[]
}

export interface CommandSearchProps {
  /** Grupos já filtrados pelo papel da sessão e com resultados de cliente já buscados. Não busca dados. */
  groups: CommandSearchGroup[]
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Texto digitado, para o chamador buscar no servidor (com debounce). */
  onQueryChange?: (query: string) => void
  /** `false` quando o chamador já filtra os resultados (busca no servidor). */
  shouldFilter?: boolean
  placeholder?: string
  emptyText?: string
  title?: string
  /** Desliga os atalhos globais (ex.: no celular, onde a busca não existe). */
  disableShortcuts?: boolean
}

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

/**
 * Busca do computador sobre `ui/command` (cmdk). Atalhos: `/` (ignorado quando o foco está num
 * campo) e `Ctrl/⌘+K`. Enter abre o item; Esc fecha e devolve o foco a quem abriu.
 */
export function CommandSearch({
  groups,
  open,
  onOpenChange,
  onQueryChange,
  shouldFilter = true,
  placeholder = 'Buscar clientes, horários, ações e telas',
  emptyText = 'Nada encontrado.',
  title = 'Busca',
  disableShortcuts = false,
}: CommandSearchProps) {
  useRestoreFocus(open)
  const openRef = React.useRef(open)
  React.useEffect(() => {
    openRef.current = open
  }, [open])

  React.useEffect(() => {
    if (disableShortcuts) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented) return
      const isK = event.key.toLowerCase() === 'k'
      if (isK && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey) {
        event.preventDefault()
        onOpenChange(!openRef.current)
        return
      }
      if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey && !isEditable(event.target)) {
        event.preventDefault()
        if (!openRef.current) onOpenChange(true)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [disableShortcuts, onOpenChange])

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description="Digite para buscar. Use as setas para escolher e Enter para abrir."
      className="rounded-panel sm:max-w-xl"
      showCloseButton={false}
    >
      <CommandInput placeholder={placeholder} onValueChange={onQueryChange} />
      <CommandList className="max-h-[min(60dvh,420px)]">
        <CommandEmpty>{emptyText}</CommandEmpty>
        {groups.map((group) => (
          <CommandGroup key={group.heading} heading={group.heading}>
            {group.items.map((item) => (
              <CommandItem
                key={item.id}
                value={`${item.id} ${item.label}`}
                keywords={item.keywords}
                onSelect={() => {
                  onOpenChange(false)
                  item.onSelect()
                }}
                className="min-h-11 rounded-chip md:min-h-10"
              >
                {item.icon}
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.hint ? <CommandShortcut>{item.hint}</CommandShortcut> : null}
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
      </CommandList>
    </CommandDialog>
  )
}
