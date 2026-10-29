// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { h, SegmentedHarness } from './harness'

function radios() {
  return screen.getAllByRole('radio')
}

describe('Segmented', () => {
  it('expõe radiogroup nomeado com uma opção marcada e tabulação única', () => {
    render(h(SegmentedHarness))
    expect(screen.getByRole('radiogroup', { name: 'Visão do dia' })).toBeTruthy()
    const [a, b, c] = radios()
    expect(a.getAttribute('aria-checked')).toBe('true')
    expect(b.getAttribute('aria-checked')).toBe('false')
    expect([a.tabIndex, b.tabIndex, c.tabIndex]).toEqual([0, -1, -1])
  })

  it('setas movem a seleção e o foco, com volta ao início e ao fim', () => {
    const onChange = vi.fn()
    render(h(SegmentedHarness, { onChange }))
    const [a, b, c] = radios()
    a.focus()

    fireEvent.keyDown(a, { key: 'ArrowRight' })
    expect(b.getAttribute('aria-checked')).toBe('true')
    expect(document.activeElement).toBe(b)
    expect(b.tabIndex).toBe(0)
    expect(a.tabIndex).toBe(-1)

    fireEvent.keyDown(b, { key: 'ArrowRight' })
    fireEvent.keyDown(c, { key: 'ArrowRight' })
    expect(a.getAttribute('aria-checked')).toBe('true')
    expect(document.activeElement).toBe(a)

    fireEvent.keyDown(a, { key: 'ArrowLeft' })
    expect(c.getAttribute('aria-checked')).toBe('true')
    expect(onChange.mock.calls.map(([id]) => id)).toEqual(['team', 'next', 'pend', 'next'])
  })

  it('Home e End vão às pontas e o clique também marca', () => {
    render(h(SegmentedHarness))
    const [a, b, c] = radios()
    fireEvent.keyDown(a, { key: 'End' })
    expect(c.getAttribute('aria-checked')).toBe('true')
    fireEvent.keyDown(c, { key: 'Home' })
    expect(a.getAttribute('aria-checked')).toBe('true')
    fireEvent.click(b)
    expect(b.getAttribute('aria-checked')).toBe('true')
  })

  it('o polegar acompanha a opção marcada e o alvo tem 44 px no celular', () => {
    const { container } = render(h(SegmentedHarness))
    const [, b] = radios()
    expect(container.querySelectorAll('[role=radio] > span[aria-hidden]').length).toBe(1)
    fireEvent.click(b)
    expect(b.querySelector('span[aria-hidden]')).toBeTruthy()
    expect(b.className).toContain('min-h-11')
  })
})
