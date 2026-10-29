// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { definirTela, instalarFetch, me, moldura, novoCliente } from './harness'

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push() {}, replace() {}, prefetch() {} }),
}))

afterEach(cleanup)

function abrir(computador: boolean, extra: Parameters<typeof instalarFetch>[0] = {}) {
  definirTela(computador)
  const chamadas = instalarFetch({
    '/api/auth/me': { status: 200, body: me('gestor', 'Rose') },
    '/api/notificacoes': { status: 404 },
    ...extra,
  })
  render(moldura(novoCliente()))
  return chamadas
}

const conta = () => screen.findByRole('button', { name: 'Conta de Rose, gestora' })

describe('menu da conta (saída)', () => {
  it('celular: o avatar do topo abre o menu por toque, Esc fecha e o foco volta ao avatar', async () => {
    abrir(false)
    const botao = await conta()
    expect(botao.className).toContain('h-11')
    botao.focus()
    fireEvent.click(botao)
    const menu = await screen.findByRole('dialog', { name: 'Conta' })
    expect(within(menu).getByRole('button', { name: /Sair da conta/ })).toBeTruthy()
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(botao))
  })

  it('computador: o avatar da barra lateral também abre o menu com a saída', async () => {
    abrir(true)
    const nav = await screen.findByRole('navigation', { name: 'Módulos' })
    fireEvent.click(within(nav).getByRole('button', { name: 'Conta de Rose, gestora' }))
    expect(await screen.findByRole('button', { name: /Sair da conta/ })).toBeTruthy()
  })

  it('"Sair da conta" chama POST /api/auth/logout; falha mostra aviso e não sai', async () => {
    const chamadas = abrir(false, { '/api/auth/logout': { status: 500 } })
    fireEvent.click(await conta())
    fireEvent.click(await screen.findByRole('button', { name: /Sair da conta/ }))
    const alerta = await screen.findByRole('alert')
    expect(alerta.textContent?.length).toBeGreaterThan(0)
    expect(chamadas).toContain('/api/auth/logout')
    expect(screen.getByRole('button', { name: /Sair da conta/ }).hasAttribute('disabled')).toBe(false)
  })
})
