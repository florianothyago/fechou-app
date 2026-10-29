// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import type { CommandSearchGroup } from '@/components/v3'

import { h, installDomStubs, SearchHarness } from './harness'

beforeAll(installDomStubs)

function groups(onSelect = vi.fn()): CommandSearchGroup[] {
  return [
    { heading: 'Clientes', items: [{ id: 'c1', label: 'Carla Mendes', hint: '9ª visita', onSelect }] },
    { heading: 'Ações', items: [{ id: 'a1', label: 'Marcar horário', onSelect: vi.fn() }] },
  ]
}

describe('CommandSearch', () => {
  it('/ fora de campo abre a busca com os grupos recebidos', async () => {
    render(h(SearchHarness, { groups: groups() }))
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.keyDown(document.body, { key: '/' })
    await screen.findByRole('dialog')
    expect(screen.getByText('Clientes')).toBeTruthy()
    expect(screen.getByText('Ações')).toBeTruthy()
    expect(screen.getByText('Carla Mendes')).toBeTruthy()
  })

  it('/ dentro de um campo é ignorado', () => {
    render(h(SearchHarness, { groups: groups() }))
    const input = screen.getByLabelText('Campo de texto')
    input.focus()
    fireEvent.keyDown(input, { key: '/' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('Ctrl+K e Cmd+K abrem e fecham, mesmo com o foco num campo', async () => {
    render(h(SearchHarness, { groups: groups() }))
    const input = screen.getByLabelText('Campo de texto')
    input.focus()
    fireEvent.keyDown(input, { key: 'k', ctrlKey: true })
    await screen.findByRole('dialog')
    fireEvent.keyDown(document.body, { key: 'k', metaKey: true })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('escolher um item fecha a busca e chama onSelect', async () => {
    const onSelect = vi.fn()
    render(h(SearchHarness, { groups: groups(onSelect) }))
    fireEvent.keyDown(document.body, { key: '/' })
    fireEvent.click(await screen.findByText('Carla Mendes'))
    expect(onSelect).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('Esc fecha e o foco volta a quem estava com ele', async () => {
    render(h(SearchHarness, { groups: groups() }))
    const origin = screen.getByRole('button', { name: 'Origem' })
    origin.focus()
    fireEvent.keyDown(origin, { key: '/' })
    await screen.findByRole('dialog')
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(origin))
  })

  it('avisa o texto digitado para o chamador buscar no servidor', async () => {
    const onQueryChange = vi.fn()
    render(h(SearchHarness, { groups: groups(), onQueryChange }))
    fireEvent.keyDown(document.body, { key: '/' })
    const input = await screen.findByRole('combobox')
    fireEvent.change(input, { target: { value: 'car' } })
    expect(onQueryChange).toHaveBeenCalledWith('car')
  })
})
