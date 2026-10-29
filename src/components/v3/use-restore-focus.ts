import * as React from 'react'

/**
 * Devolve o foco ao elemento que o tinha quando a folha, o painel ou a busca abriu.
 * O Radix só faz isso sozinho quando existe um `Trigger`; aqui o estado é controlado por quem
 * chama (botão, atalho `/`), então guardamos a origem nós mesmos. `useLayoutEffect` roda antes
 * do Radix mover o foco para dentro.
 */
export function useRestoreFocus(open: boolean) {
  const origin = React.useRef<HTMLElement | null>(null)
  const wasOpen = React.useRef(false)

  React.useLayoutEffect(() => {
    if (open && !wasOpen.current) {
      const active = document.activeElement
      origin.current = active instanceof HTMLElement && active !== document.body ? active : null
    }
    if (!open && wasOpen.current) {
      const target = origin.current
      origin.current = null
      if (target?.isConnected) {
        // depois de o Radix soltar a armadilha de foco
        window.setTimeout(() => target.focus(), 0)
      }
    }
    wasOpen.current = open
  }, [open])
}
