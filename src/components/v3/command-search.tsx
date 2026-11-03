'use client'

import * as React from 'react'

import {
  Command as CommandPrimitive,
} from 'cmdk'
import { SearchIcon } from 'lucide-react'

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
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
  placeholder = 'Buscar cliente, atendimento, pagamento ou ação',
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
      className="top-[90px] translate-y-0 sm:max-w-[600px] rounded-[26px] border-0 bg-tile/95 p-2 shadow-float ring-1 ring-ink/7 backdrop-blur-md gap-0"
      showCloseButton={false}
    >
      <div className="flex h-[52px] items-center gap-3 border-b border-hair px-3.5">
        <SearchIcon className="size-5 shrink-0 text-ink-2" aria-hidden="true" />
        <CommandPrimitive.Input
          placeholder={placeholder}
          onValueChange={onQueryChange}
          className="flex-1 border-0 bg-transparent text-[16px] text-ink placeholder:text-ink-3 outline-none"
        />
        <kbd className="ml-auto rounded-lg bg-fill px-2.5 py-1 text-[11px] font-semibold text-ink-2">Esc</kbd>
      </div>
      <CommandList className="max-h-[380px] overflow-y-auto px-1 py-1.5">
        <CommandEmpty className="py-8 text-center text-[13px] text-ink-3">{emptyText}</CommandEmpty>
        {groups.map((group) => (
          <CommandGroup
            key={group.heading}
            heading={group.heading}
            className="[&_[cmdk-group-heading]]:text-[11.5px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-ink-3 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:pb-1 p-0"
          >
            {group.items.map((item) => (
              <CommandItem
                key={item.id}
                value={`${item.id} ${item.label} ${item.keywords?.join(' ') ?? ''}`}
                keywords={item.keywords}
                onSelect={() => {
                  onOpenChange(false)
                  item.onSelect()
                }}
                className="flex items-center gap-3 w-full px-2.5 py-2.25 rounded-[14px] text-[13.5px] font-medium text-ink transition-colors hover:bg-purple-50/70 data-[selected=true]:bg-purple-50/70 data-[selected=true]:text-ink text-ink cursor-pointer"
              >
                {item.icon ? (
                  <span className="shrink-0 text-ink-2 [&_svg]:size-[18px]">{item.icon}</span>
                ) : (
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-purple-50 text-[11px] font-semibold text-purple-d" aria-hidden="true">
                    {item.label.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.hint ? (
                  item.hint.length <= 2 ? (
                    <kbd className="ml-auto rounded-md bg-fill px-2 py-0.5 text-[11px] font-semibold text-ink-2 tabular-nums">
                      {item.hint}
                    </kbd>
                  ) : (
                    <span className="ml-auto text-xs text-ink-3 font-normal tabular-nums">{item.hint}</span>
                  )
                ) : null}
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
      </CommandList>
    </CommandDialog>
  )
}
