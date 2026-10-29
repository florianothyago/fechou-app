'use client'

/**
 * Substituída pela moldura v3 (`src/features/shell`, montada em `src/app/layout.tsx`).
 *
 * As páginas atuais ainda importam este componente com as props antigas; ele agora não desenha nada
 * para não duplicar a navegação. Quando cada página migrar (UI-01..08), o import e este arquivo saem.
 * O atalho "Config" que abria o `ConfigDrawer` virou o ícone de Configurações da moldura (`/configuracoes`).
 */
export function BottomNav(props: { tema?: 'day' | 'night'; onOpenConfig?: () => void; userName?: string }) {
  void props
  return null
}
