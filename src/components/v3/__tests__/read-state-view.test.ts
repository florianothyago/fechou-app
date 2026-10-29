// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { ReadStateView, formatUpdatedAt } from '@/components/v3'
import type { ReadState } from '@/features/shared/feedback/read-state'

import { h } from './harness'

const UPDATED_AT = '2026-10-29T13:16:00.000Z' // 10:16 em Brasília

function view(state: ReadState<string[]>, extra: Record<string, unknown> = {}) {
  return render(
    h(
      ReadStateView<string[]>,
      { state, isEmpty: (v) => v.length === 0, empty: { title: 'Nenhuma comanda ainda', description: 'Tudo em dia.' }, ...extra },
      (value: string[]) => h('p', null, `Dados: ${value.join(',')}`),
    ),
  )
}

describe('ReadStateView', () => {
  it('carregando e idle mostram esqueleto ocupado, sem dado', () => {
    for (const status of ['loading', 'idle'] as const) {
      const { unmount } = view({ status })
      const box = screen.getByRole('status', { name: 'Carregando' })
      expect(box.getAttribute('aria-busy')).toBe('true')
      expect(screen.queryByText(/Dados:/)).toBeNull()
      unmount()
    }
  })

  it('vazio explica e oferece ação opcional', () => {
    view({ status: 'ready', value: [], updatedAt: UPDATED_AT }, { empty: { title: 'Nenhuma comanda ainda', description: 'Tudo em dia.', action: h('button', null, 'Copiar link') } })
    expect(screen.getByText('Nenhuma comanda ainda')).toBeTruthy()
    expect(screen.getByText('Tudo em dia.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Copiar link' })).toBeTruthy()
    expect(screen.queryByText(/Dados:/)).toBeNull()
  })

  it('erro avisa com role alert, não vira vazio e permite tentar de novo', () => {
    const onRetry = vi.fn()
    view({ status: 'error', error: new Error('falha') }, { onRetry })
    expect(screen.getByRole('alert').textContent).toContain('Não foi possível carregar')
    expect(screen.queryByText('Nenhuma comanda ainda')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Tentar de novo/ }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('erro sem onRetry não mostra o botão', () => {
    view({ status: 'error', error: new Error('falha') })
    expect(screen.queryByRole('button', { name: /Tentar de novo/ })).toBeNull()
  })

  it('desatualizado mantém o dado e mostra o selo com a hora', () => {
    view({ status: 'stale', value: ['A'], error: new Error('falha'), updatedAt: UPDATED_AT })
    expect(screen.getByText('Dados: A')).toBeTruthy()
    expect(screen.getByRole('status').textContent).toContain('Mostrando dados de 10:16')
  })

  it('pronto e atualizando mostram o dado; atualizando fica ocupado', () => {
    const { unmount } = view({ status: 'ready', value: ['A'], updatedAt: UPDATED_AT })
    expect(screen.getByText('Dados: A')).toBeTruthy()
    expect(screen.queryByRole('status')).toBeNull()
    unmount()
    const { container } = view({ status: 'refreshing', value: ['B'], updatedAt: UPDATED_AT })
    expect(screen.getByText('Dados: B')).toBeTruthy()
    expect(container.firstElementChild?.getAttribute('aria-busy')).toBe('true')
  })

  it('formata a hora em Brasília e tolera data inválida', () => {
    expect(formatUpdatedAt(UPDATED_AT)).toBe('10:16')
    expect(formatUpdatedAt('lixo')).toBe('')
  })
})
