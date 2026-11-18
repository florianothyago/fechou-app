// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { formatarHa } from '../hooks/notifications'
import { definirTela, instalarFetch, me, moldura, novoCliente, type Rotas } from './harness'

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push() {}, replace() {}, prefetch() {} }),
}))

afterEach(cleanup)

function abrir(computador: boolean, notificacoes: Rotas[string]) {
  definirTela(computador)
  const chamadas = instalarFetch({ '/api/auth/me': { status: 200, body: me('gestor') }, '/api/notificacoes': notificacoes })
  render(moldura(novoCliente()))
  return chamadas
}

const sino = () => screen.findByRole('button', { name: /^Notificações/ })

describe('sino de notificações: estados', () => {
  it('404 (rota do M4 ainda não existe) vira "ainda sem notificações", sem erro', async () => {
    abrir(false, { status: 404 })
    fireEvent.click(await sino())
    const dialogo = await screen.findByRole('dialog')
    expect(await within(dialogo).findByText('Ainda sem notificações')).toBeTruthy()
    expect(within(dialogo).queryByRole('alert')).toBeNull()
  })

  it('lista vazia (200) também mostra o estado vazio', async () => {
    abrir(false, { status: 200, body: [] })
    fireEvent.click(await sino())
    expect(await screen.findByText('Ainda sem notificações')).toBeTruthy()
  })

  it('erro de servidor aparece como erro com "Tentar de novo", nunca como vazio', async () => {
    const chamadas = abrir(false, { status: 500 })
    fireEvent.click(await sino())
    const dialogo = await screen.findByRole('dialog')
    const alerta = await within(dialogo).findByRole('alert')
    expect(alerta.textContent).toContain('Não foi possível carregar as notificações')
    expect(within(dialogo).queryByText('Ainda sem notificações')).toBeNull()
    const antes = chamadas.filter((c) => c === '/api/notificacoes').length
    fireEvent.click(within(dialogo).getByRole('button', { name: /Tentar de novo/ }))
    await waitFor(() => expect(chamadas.filter((c) => c === '/api/notificacoes').length).toBeGreaterThan(antes))
  })

  it('carregando mostra o esqueleto ocupado', async () => {
    abrir(false, () => new Promise(() => {}))
    fireEvent.click(await sino())
    const dialogo = await screen.findByRole('dialog')
    const esqueleto = await within(dialogo).findByRole('status', { name: 'Carregando' })
    expect(esqueleto.getAttribute('aria-busy')).toBe('true')
  })

  it('lista notificações com título, apoio e quando; o sino avisa quantas não foram lidas', async () => {
    abrir(false, {
      status: 200,
      body: {
        itens: [
          { id: 'a', tipo: 'reserva', titulo: 'Nova reserva pelo link', descricao: 'Sofia · amanhã 09:00', ocorridoEm: new Date(Date.now() - 5 * 60_000).toISOString() },
          { id: 'b', tipo: 'cancelamento', titulo: 'Cancelamento', descricao: 'Fernanda · 17:00', ocorridoEm: new Date(Date.now() - 40 * 60_000).toISOString(), lida: true },
        ],
      },
    })
    const botao = await screen.findByRole('button', { name: 'Notificações, 1 não lidas' })
    fireEvent.click(botao)
    const lista = await screen.findByRole('list', { name: 'Notificações' })
    expect(within(lista).getAllByRole('listitem')).toHaveLength(2)
    expect(within(lista).getByText('Nova reserva pelo link')).toBeTruthy()
    expect(within(lista).getByText('há 5 min')).toBeTruthy()
  })

  it('resposta fora do formato é erro, não lista vazia', async () => {
    abrir(false, { status: 200, body: { itens: 'nada' } })
    fireEvent.click(await sino())
    expect(await screen.findByRole('alert')).toBeTruthy()
  })
})

describe('sino de notificações: celular (folha) e computador (popover)', () => {
  it('celular abre folha com título em foco, Esc fecha e o foco volta ao sino', async () => {
    abrir(false, { status: 404 })
    const botao = await sino()
    botao.focus()
    fireEvent.click(botao)
    const dialogo = await screen.findByRole('dialog')
    const titulo = within(dialogo).getByRole('heading', { name: 'Notificações' })
    await waitFor(() => expect(document.activeElement).toBe(titulo))
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(botao))
  })

  it('celular: o botão Fechar da folha também fecha', async () => {
    abrir(false, { status: 404 })
    fireEvent.click(await sino())
    const dialogo = await screen.findByRole('dialog')
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Fechar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('computador abre popover (não folha), Esc fecha e o foco volta ao sino', async () => {
    abrir(true, { status: 404 })
    const botao = await sino()
    botao.focus()
    fireEvent.click(botao)
    const popover = await screen.findByRole('dialog', { name: 'Notificações' })
    expect(popover.getAttribute('data-slot')).toBe('popover-content')
    expect(botao.getAttribute('aria-expanded')).toBe('true')
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(botao))
  })

  it('o sino é alcançável por teclado e tem alvo de 44 px', async () => {
    abrir(false, { status: 404 })
    const botao = await sino()
    expect(botao.className).toContain('size-11')
    botao.focus()
    expect(document.activeElement).toBe(botao)
    fireEvent.keyDown(botao, { key: 'Enter' })
  })
})

describe('formatarHa', () => {
  const agora = new Date('2026-10-29T15:00:00.000Z').getTime()
  it('formata minutos, horas, ontem e data', () => {
    expect(formatarHa('2026-10-29T14:55:00.000Z', agora)).toBe('há 5 min')
    expect(formatarHa('2026-10-29T12:00:00.000Z', agora)).toBe('há 3 h')
    expect(formatarHa('2026-10-28T10:00:00.000Z', agora)).toBe('ontem')
    expect(formatarHa(null, agora)).toBe('')
    expect(formatarHa('lixo', agora)).toBe('')
  })
})
