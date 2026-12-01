// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { definirTela, instalarRede, renderizar, SALAO } from '../../../../tests/helpers/ui/apoio'
import { duasPaginas, fichaDeCliente, linhaDeCliente } from '../../../../tests/helpers/ui/clientes'
import { ClientesComputador } from '../screens/clientes-computador'

const tela = () => renderizar(<ClientesComputador salaoId={SALAO} papel="gestor" userName="Rose" />)
const uma = (extra: Record<string, unknown> = {}) => ({ 'GET /api/clientes': { status: 200, body: { itens: [linhaDeCliente(1, extra)], nextCursor: null } } })

beforeEach(() => definirTela(true))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Clientes no computador (THY-59)', () => {
  it('lista, contador e busca enxergam além das 50 primeiras', async () => {
    instalarRede(duasPaginas())
    tela()
    expect(await screen.findByText('60 clientes')).toBeTruthy()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zuleica' } })
    expect(screen.getByText('Zuleica Prado')).toBeTruthy()
    expect(screen.queryByText('Cliente 001')).toBeNull()
  })

  it('erro não mostra contadores zerados nem "Nenhuma cliente"; tentar de novo carrega', async () => {
    let falhar = true
    instalarRede({ 'GET /api/clientes': () => (falhar ? { status: 403, body: { erro: 'x' } } : { status: 200, body: { itens: [linhaDeCliente(1)], nextCursor: null } }) })
    tela()
    expect(await screen.findByText('Não foi possível carregar as clientes')).toBeTruthy()
    expect(screen.queryByText(/^0 clientes/)).toBeNull()
    expect(screen.queryByText(/Nenhuma cliente encontrada/)).toBeNull()
    expect(screen.queryByText('Para chamar de volta hoje')).toBeNull()
    falhar = false
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Cliente 001')).toBeTruthy()
    expect(screen.getByText('1 cliente')).toBeTruthy()
  })

  it('nova cliente que falha mantém o formulário preenchido e avisa; cancelar limpa o aviso', async () => {
    instalarRede({ ...uma(), 'POST /api/clientes': { status: 500, body: { erro: 'x' } } })
    tela()
    await screen.findByText('Cliente 001')
    fireEvent.click(screen.getByRole('button', { name: 'Nova cliente' }))
    const nome = screen.getByPlaceholderText('Nome da cliente') as HTMLInputElement
    fireEvent.change(nome, { target: { value: 'Maria' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível cadastrar a cliente')
    expect(nome.value).toBe('Maria')
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Nova cliente' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('cuidado que não salva avisa e mantém o texto', async () => {
    instalarRede({
      ...uma(),
      'GET /api/clientes/c001': { status: 200, body: fichaDeCliente(1) },
      'POST /api/clientes/c001/cuidados': { status: 500, body: { erro: 'x' } },
    })
    tela()
    fireEvent.click(await screen.findByText('Cliente 001'))
    const painel = await screen.findByRole('dialog')
    fireEvent.click(await within(painel).findByRole('button', { name: '+ Adicionar cuidado' }))
    const texto = within(painel).getByPlaceholderText(/Alergia a amônia/) as HTMLInputElement
    fireEvent.change(texto, { target: { value: 'Alergia' } })
    fireEvent.click(within(painel).getByRole('checkbox'))
    fireEvent.click(within(painel).getByRole('button', { name: 'Salvar cuidado' }))
    expect((await within(painel).findByRole('alert')).textContent).toContain('Não foi possível salvar o cuidado')
    expect(texto.value).toBe('Alergia')
  })

  it('ficha que não carrega oferece tentar de novo', async () => {
    let falhar = true
    instalarRede({ ...uma(), 'GET /api/clientes/c001': () => (falhar ? { status: 403, body: { erro: 'x' } } : { status: 200, body: fichaDeCliente(1) }) })
    tela()
    fireEvent.click(await screen.findByText('Cliente 001'))
    const painel = await screen.findByRole('dialog')
    expect(await within(painel).findByText('Não foi possível carregar a ficha da cliente')).toBeTruthy()
    falhar = false
    fireEvent.click(within(painel).getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(screen.getByRole('button', { name: '+ Adicionar cuidado' })).toBeTruthy())
  })

  it.each([['5511987654321'], ['11987654321']])('WhatsApp com %s leva o 55 uma vez só, na lista e na ficha', async (telefone) => {
    const abrir = vi.fn()
    vi.stubGlobal('open', abrir)
    instalarRede({ ...uma({ telefone }), 'GET /api/clientes/c001': { status: 200, body: fichaDeCliente(1, { telefone }) } })
    tela()
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir WhatsApp de Cliente 001' }))
    expect(abrir.mock.calls[0][0]).toMatch(/^https:\/\/wa\.me\/5511987654321(\?text=)?$/)
    fireEvent.click(screen.getByText('Cliente 001'))
    const painel = await screen.findByRole('dialog')
    fireEvent.click(await within(painel).findByRole('button', { name: 'Mandar mensagem' }))
    expect(abrir.mock.calls[1][0]).toMatch(/^https:\/\/wa\.me\/5511987654321(\?text=)?$/)
  })

  it('telefone inválido não oferece WhatsApp', async () => {
    instalarRede({ ...uma({ telefone: '123' }), 'GET /api/clientes/c001': { status: 200, body: fichaDeCliente(1, { telefone: '123' }) } })
    tela()
    await screen.findByText('Cliente 001')
    expect(screen.queryByRole('button', { name: /Abrir WhatsApp/ })).toBeNull()
    fireEvent.click(screen.getByText('Cliente 001'))
    const painel = await screen.findByRole('dialog')
    expect((await within(painel).findByRole('button', { name: 'WhatsApp inválido' })).hasAttribute('disabled')).toBe(true)
  })
})
