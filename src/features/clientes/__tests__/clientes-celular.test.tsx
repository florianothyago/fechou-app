// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { definirTela, instalarRede, renderizar, SALAO } from '../../../../tests/helpers/ui/apoio'
import { ClientesCelular } from '../components/clientes-celular'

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
