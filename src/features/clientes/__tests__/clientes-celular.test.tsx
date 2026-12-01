// @vitest-environment jsdom
import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { definirTela, instalarRede, renderizar, SALAO } from '../../../../tests/helpers/ui/apoio'
import { duasPaginas, fichaDeCliente, hojeLocal, linhaDeCliente } from '../../../../tests/helpers/ui/clientes'
import { ClientesCelular } from '../screens/clientes-celular'

const LISTA = 'GET /api/clientes'
const ORIGENS = 'GET /api/clientes/origens'
const REATIVACAO = 'GET /api/clientes/reativacao'

const linha = (id: string, nome: string, ritmo: string) => ({
  id,
  nome,
  telefone: '11987654321',
  email: null,
  visitas: 3,
  totalGasto: 300,
  ultimaVisita: '2026-08-31',
  ritmo,
  cicloDias: 35,
})

beforeEach(() => definirTela(false))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Clientes no celular', () => {
  it('mostra origens do servidor e a sugestão de reativação', async () => {
    instalarRede({
      [LISTA]: { status: 200, body: { itens: [linha('c1', 'Renata Costa', 'passou'), linha('c2', 'Bianca Dias', 'passou')], nextCursor: null } },
      [ORIGENS]: {
        status: 200,
        body: { mes: '2026-10', total: 4, origens: [{ origem: 'instagram', quantidade: 3 }, { origem: 'link_reserva', quantidade: 1 }] },
      },
      [REATIVACAO]: {
        status: 200,
        body: { clientes: [{ id: 'c1', nome: 'Renata Costa', telefone: '11987654321', diasSemVir: 58 }, { id: 'c2', nome: 'Bianca Dias', telefone: '11911112222', diasSemVir: 52 }], bloqueados: [] },
      },
    })
    renderizar(<ClientesCelular salaoId={SALAO} papel="gestor" />)

    expect(await screen.findByText('De onde vêm as clientes novas')).toBeTruthy()
    expect(await screen.findByText('Instagram')).toBeTruthy()
    expect(screen.getByText('Link de reserva')).toBeTruthy()
    expect(screen.getByText('outubro')).toBeTruthy()

    expect(await screen.findByText('Clientes sumidas')).toBeTruthy()
    expect(screen.getByText(/Renata e Bianca/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Ver sumidas' }))
    expect(screen.getByRole('button', { name: /Sumidas/ }).getAttribute('aria-pressed')).toBe('true')
  })

  it('sem fila de reativação não mostra Sugestão', async () => {
    instalarRede({
      [LISTA]: { status: 200, body: { itens: [linha('c1', 'Renata Costa', 'em_dia')], nextCursor: null } },
      [ORIGENS]: { status: 200, body: { mes: '2026-10', total: 0, origens: [] } },
      [REATIVACAO]: { status: 200, body: { clientes: [], bloqueados: [] } },
    })
    renderizar(<ClientesCelular salaoId={SALAO} papel="gestor" />)
    expect(await screen.findByText('Nenhuma cliente nova neste mês.')).toBeTruthy()
    expect(screen.queryByText('Sugestão')).toBeNull()
  })
})

const semBlocos = {
  [ORIGENS]: { status: 200, body: { mes: '2026-10', total: 0, origens: [] } },
  [REATIVACAO]: { status: 200, body: { clientes: [], bloqueados: [] } },
}
const lista = (...itens: unknown[]) => ({ [LISTA]: { status: 200, body: { itens, nextCursor: null } } })
const buscar = (texto: string) => fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar cliente' }), { target: { value: texto } })

describe('Clientes no celular (THY-59)', () => {
  it('carrega além de 50: contador e busca enxergam a segunda página', async () => {
    instalarRede({ ...duasPaginas(), ...semBlocos })
    renderizar(<ClientesCelular salaoId={SALAO} papel="gestor" />)
    expect(await screen.findByText('60 clientes')).toBeTruthy()
    buscar('zuleica')
    expect(screen.getByText('Zuleica Prado')).toBeTruthy()
    expect(screen.queryByText('Cliente 001')).toBeNull()
  })

  it('busca por nome filtra; busca por telefone ignora a máscara', async () => {
    instalarRede({ ...lista(linhaDeCliente(1, { nome: 'Ana Lima', telefone: '11911110000' }), linhaDeCliente(2, { nome: 'Bia Souza', telefone: '11922220000' })), ...semBlocos })
    renderizar(<ClientesCelular salaoId={SALAO} papel="gestor" />)
    await screen.findByText('Ana Lima')
    buscar('ana')
    expect(screen.getByText('Ana Lima')).toBeTruthy()
    expect(screen.queryByText('Bia Souza')).toBeNull()
    buscar('(11) 92222')
    expect(screen.getByText('Bia Souza')).toBeTruthy()
    expect(screen.queryByText('Ana Lima')).toBeNull()
  })

  it('"Hoje" mostra quem veio na data de hoje', async () => {
    instalarRede({
      ...lista(linhaDeCliente(1, { nome: 'Veio Hoje', ultimaVisita: hojeLocal() }), linhaDeCliente(2, { nome: 'Veio Ontem', ultimaVisita: hojeLocal(-1) }), linhaDeCliente(3, { nome: 'Nunca Veio', ultimaVisita: null })),
      ...semBlocos,
    })
    renderizar(<ClientesCelular salaoId={SALAO} papel="gestor" />)
    await screen.findByText('Veio Ontem')
    const aba = screen.getByRole('button', { name: /^Hoje/ })
    expect(within(aba).getByText('1')).toBeTruthy()
    fireEvent.click(aba)
    expect(screen.getByText('Veio Hoje')).toBeTruthy()
    expect(screen.queryByText('Veio Ontem')).toBeNull()
    expect(screen.queryByText('Nunca Veio')).toBeNull()
  })

  it('erro na lista não vira "0 clientes"; tentar de novo carrega', async () => {
    let falhar = true
    instalarRede({
      [LISTA]: () => (falhar ? { status: 403, body: { erro: 'x' } } : { status: 200, body: { itens: [linhaDeCliente(1)], nextCursor: null } }),
      ...semBlocos,
    })
    renderizar(<ClientesCelular salaoId={SALAO} papel="gestor" />)
    expect(await screen.findByText('Não foi possível carregar as clientes')).toBeTruthy()
    expect(screen.queryByText(/^0 clientes/)).toBeNull()
    expect(screen.queryByText('Nenhuma cliente encontrada.')).toBeNull()
    falhar = false
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('1 cliente')).toBeTruthy()
  })

  it('WhatsApp leva o 55 uma vez só, na sugestão e na ficha', async () => {
    const comDdi = { telefone: '5511987654321', ritmo: 'passou' }
    instalarRede({
      ...lista(linhaDeCliente(1, comDdi)),
      [ORIGENS]: { status: 200, body: { mes: '2026-10', total: 0, origens: [] } },
      [REATIVACAO]: { status: 200, body: { clientes: [{ id: 'c001', nome: 'Cliente 001', telefone: '5511987654321', diasSemVir: 58 }], bloqueados: [] } },
      'GET /api/clientes/c001': { status: 200, body: fichaDeCliente(1, comDdi) },
    })
    renderizar(<ClientesCelular salaoId={SALAO} papel="gestor" />)
    const sugestao = await screen.findByRole('link', { name: 'Chamar no WhatsApp' })
    expect(sugestao.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/5511987654321\?text=.+/)
    fireEvent.click(screen.getByRole('button', { name: /Cliente 001/ }))
    expect((await screen.findByRole('link', { name: 'WhatsApp' })).getAttribute('href')).toMatch(/^https:\/\/wa\.me\/5511987654321(\?text=)?$/)
    expect(screen.getByRole('link', { name: 'Chamar' }).getAttribute('href')).toMatch(/^https:\/\/wa\.me\/5511987654321\?text=.+/)
  })

  it('telefone inválido não gera link de WhatsApp', async () => {
    instalarRede({ ...lista(linhaDeCliente(1)), ...semBlocos, 'GET /api/clientes/c001': { status: 200, body: fichaDeCliente(1, { telefone: '123' }) } })
    renderizar(<ClientesCelular salaoId={SALAO} papel="gestor" />)
    fireEvent.click(await screen.findByRole('button', { name: /Cliente 001/ }))
    expect(await screen.findByText('WhatsApp')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'WhatsApp' })).toBeNull()
  })
})
