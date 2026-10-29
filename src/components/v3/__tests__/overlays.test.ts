// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeAll, describe, expect, it } from 'vitest'

import { h, installDomStubs, PanelHarness, SheetHarness } from './harness'

beforeAll(installDomStubs)

describe('Sheet3', () => {
  it('abre com o título em foco e o rodapé fixo fora da área rolável', async () => {
    render(h(SheetHarness))
    fireEvent.click(screen.getByRole('button', { name: 'Abrir folha' }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog.getAttribute('aria-labelledby')).toBeTruthy()
    const title = screen.getByRole('heading', { name: 'Extrato' })
    await waitFor(() => expect(document.activeElement).toBe(title))
    const footerButton = screen.getByRole('button', { name: 'Confirmar' })
    const scroller = screen.getByText('Conteúdo da folha').parentElement as HTMLElement
    expect(scroller.className).toContain('overflow-y-auto')
    expect(scroller.contains(footerButton)).toBe(false)
    expect(dialog.className).toContain('rounded-[34px]')
    expect(dialog.className).toContain('inset-x-2')
  })

  it('Esc fecha e o foco volta ao botão de origem', async () => {
    render(h(SheetHarness))
    const origin = screen.getByRole('button', { name: 'Abrir folha' })
    origin.focus()
    fireEvent.click(origin)
    await screen.findByRole('dialog')
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(origin))
  })

  it('não fecha por Esc quando dismissible é falso', async () => {
    render(h(SheetHarness, { dismissible: false }))
    fireEvent.click(screen.getByRole('button', { name: 'Abrir folha' }))
    await screen.findByRole('dialog')
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(screen.queryByRole('dialog')).not.toBeNull()
  })
})

describe('SidePanel', () => {
  it('abre com título associado e largura entre 400 e 520 px', async () => {
    render(h(PanelHarness))
    fireEvent.click(screen.getByRole('button', { name: 'Abrir painel' }))
    const dialog = await screen.findByRole('dialog', { name: 'Carla Mendes' })
    expect(dialog.className).toContain('sm:w-[clamp(400px,40vw,520px)]')
    expect(screen.getByText('Detalhe do atendimento')).toBeTruthy()
    expect(screen.getByText('Rodapé')).toBeTruthy()
  })

  it('Esc fecha e o foco volta à origem', async () => {
    render(h(PanelHarness))
    const origin = screen.getByRole('button', { name: 'Abrir painel' })
    origin.focus()
    fireEvent.click(origin)
    await screen.findByRole('dialog')
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(origin))
  })

  it('o botão Fechar fecha o painel e tem alvo de 44 px', async () => {
    render(h(PanelHarness))
    fireEvent.click(screen.getByRole('button', { name: 'Abrir painel' }))
    const close = await screen.findByRole('button', { name: 'Fechar' })
    expect(close.className).toContain('size-11')
    fireEvent.click(close)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })
})
