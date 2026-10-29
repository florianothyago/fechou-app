// Apoio dos testes do kit v3. Os testes ficam em `.test.ts` (o vitest só roda `.test.tsx` em `tests/`),
// então o JSX mora aqui e os testes montam os componentes com `createElement`.
import * as React from 'react'

import { CommandSearch, Segmented, Sheet3, SidePanel, type CommandSearchGroup } from '@/components/v3'

/** `createElement` sem checagem de props: os testes são `.test.ts` (sem JSX) e o tipo dos componentes é checado nas páginas. */
export const h = React.createElement as unknown as (type: unknown, props?: unknown, ...children: unknown[]) => React.ReactElement

/** jsdom não tem estas APIs; vaul, cmdk e Radix usam. */
export function installDomStubs() {
  const w = window as unknown as Record<string, unknown>
  if (!w.ResizeObserver) {
    w.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  }
  if (!w.matchMedia) {
    w.matchMedia = (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent: () => false,
    })
  }
  Element.prototype.scrollIntoView ??= function scrollIntoView() {}
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.releasePointerCapture ??= () => {}
}

export function SegmentedHarness({ onChange }: { onChange?: (id: string) => void }) {
  const [value, setValue] = React.useState('pend')
  return (
    <Segmented
      label="Visão do dia"
      value={value}
      onChange={(id) => {
        setValue(id)
        onChange?.(id)
      }}
      options={[
        { id: 'pend', label: 'Pendências', count: 4 },
        { id: 'team', label: 'Equipe' },
        { id: 'next', label: 'Próximos' },
      ]}
    />
  )
}

export function SheetHarness({ dismissible = true }: { dismissible?: boolean }) {
  const [open, setOpen] = React.useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir folha
      </button>
      <Sheet3
        open={open}
        onOpenChange={setOpen}
        title="Extrato"
        description="Ganhos de hoje"
        dismissible={dismissible}
        footer={<button type="button">Confirmar</button>}
      >
        <p>Conteúdo da folha</p>
      </Sheet3>
    </>
  )
}

export function PanelHarness() {
  const [open, setOpen] = React.useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir painel
      </button>
      <SidePanel open={open} onOpenChange={setOpen} title="Carla Mendes" footer={<span>Rodapé</span>}>
        <p>Detalhe do atendimento</p>
      </SidePanel>
    </>
  )
}

export function SearchHarness({
  groups,
  onQueryChange,
}: {
  groups: CommandSearchGroup[]
  onQueryChange?: (q: string) => void
}) {
  const [open, setOpen] = React.useState(false)
  return (
    <>
      <input aria-label="Campo de texto" />
      <button type="button">Origem</button>
      <CommandSearch groups={groups} open={open} onOpenChange={setOpen} onQueryChange={onQueryChange} />
    </>
  )
}
