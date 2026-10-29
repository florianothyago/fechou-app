// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { Money, Pill, PillGroup, PillTag, SectionHeader, Tile, formatBRL } from '@/components/v3'

import { h } from './harness'

describe('Tile', () => {
  it('aplica a variante de vidro, a opaca e a secundária', () => {
    render(
      h('div', null, [
        h(Tile, { key: 'g', variant: 'glass', 'data-testid': 'g' }, 'vidro'),
        h(Tile, { key: 's', 'data-testid': 's' }, 'opaca'),
        h(Tile, { key: 'm', variant: 'muted', 'data-testid': 'm' }, 'secundária'),
      ]),
    )
    const glass = screen.getByTestId('g')
    const solid = screen.getByTestId('s')
    expect(glass.dataset.variant).toBe('glass')
    expect(glass.className).toContain('glass')
    expect(glass.className).not.toContain('bg-tile/90')
    expect(solid.dataset.variant).toBe('solid')
    expect(solid.className).toContain('bg-tile/90')
    expect(screen.getByTestId('m').className).toContain('bg-tile-2')
  })

  it('usa o elemento pedido', () => {
    render(h(Tile, { as: 'section', 'aria-label': 'Resumo' }, 'x'))
    expect(screen.getByRole('region', { name: 'Resumo' }).tagName).toBe('SECTION')
  })
})

describe('Pill e PillGroup', () => {
  it('liga e desliga pelo aria-pressed e mostra o contador', () => {
    const onClick = vi.fn()
    render(
      h(PillGroup, { label: 'Filtrar atendimentos' }, [
        h(Pill, { key: 'a', pressed: true, count: 6, onClick }, 'Todos'),
        h(Pill, { key: 'b' }, 'Equipe'),
      ]),
    )
    const group = screen.getByRole('group', { name: 'Filtrar atendimentos' })
    expect(group).toBeTruthy()
    const all = screen.getByRole('button', { name: /Todos/ })
    expect(all.getAttribute('aria-pressed')).toBe('true')
    expect(all.textContent).toContain('6')
    expect(screen.getByRole('button', { name: 'Equipe' }).getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(all)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('garante alvo de 44 px no celular', () => {
    render(h(Pill, null, 'Filtro'))
    expect(screen.getByRole('button').className).toContain('min-h-11')
  })

  it('etiqueta de status mostra ícone e texto', () => {
    render(h(PillTag, { tone: 'warn', icon: h('svg', { 'data-testid': 'icone' }) }, 'Não veio'))
    expect(screen.getByText('Não veio').dataset.tone).toBe('warn')
    expect(screen.getByTestId('icone')).toBeTruthy()
  })
})

describe('SectionHeader', () => {
  it('renderiza título no nível pedido, dica, descrição e ação', () => {
    render(
      h(SectionHeader, {
        title: 'Agenda de hoje',
        hint: 'mantidas',
        description: 'Texto de apoio',
        action: h('button', null, 'Ver tudo'),
        level: 3,
      }),
    )
    expect(screen.getByRole('heading', { level: 3 }).textContent).toContain('Agenda de hoje')
    expect(screen.getByText('mantidas')).toBeTruthy()
    expect(screen.getByText('Texto de apoio')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Ver tudo' })).toBeTruthy()
  })
})

describe('Money', () => {
  it('formata em BRL com centavos menores', () => {
    const { container } = render(h(Money, { value: 1250 }))
    expect(screen.getByText('R$ 1.250,00')).toBeTruthy()
    expect(container.querySelector('[data-money-cents]')?.textContent).toBe(',00')
    expect(container.firstElementChild?.className).toContain('tabular-nums')
    expect(container.firstElementChild?.className).toContain('font-light')
  })

  it('separa milhar e arredonda centavos', () => {
    expect(formatBRL(1234567.891)).toBe('R$ 1.234.567,89')
    expect(formatBRL(0.5)).toBe('R$ 0,50')
    expect(formatBRL(-95)).toBe('−R$ 95,00')
  })

  it('nunca transforma ausência ou erro em R$ 0,00', () => {
    const { container, rerender } = render(h(Money, { value: null }))
    expect(screen.getByText('Valor indisponível')).toBeTruthy()
    expect(container.textContent).not.toContain('0,00')
    rerender(h(Money, { value: 230, state: 'error' }))
    expect(container.textContent).not.toContain('230')
    expect(container.firstElementChild?.getAttribute('data-state')).toBe('error')
  })

  it('marca dado desatualizado e sem confirmação', () => {
    const { container, rerender } = render(h(Money, { value: 230, state: 'stale' }))
    expect(container.firstElementChild?.getAttribute('data-state')).toBe('stale')
    rerender(h(Money, { value: 230, state: 'unsure' }))
    expect(container.firstElementChild?.className).toContain('decoration-dashed')
  })
})
