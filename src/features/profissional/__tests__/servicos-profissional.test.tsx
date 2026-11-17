// UI-FUND-02 B.5: Serviços da profissional v3 — estados e casos de borda da tela.
import * as React from 'react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'

import { decodificarServicosProfissional, type ServicosProfissional } from '../api/servicos'
import { contagem, duracao, preco, vezes } from '../model/servicos'
import { ServicosDaProfissional } from '../screens/servicos-profissional'

let resultado: Record<string, unknown> = {}
vi.mock('../hooks/use-servicos-profissional', () => ({ useServicosProfissional: () => resultado }))
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }))

const me = { id: 'u1', salonId: 's1', nome: 'Rita', papel: 'profissional' as const, salaoNome: 'Salão' }
const pronto = (data: ServicosProfissional) => ({ status: 'success', fetchStatus: 'idle', data, error: null, dataUpdatedAt: 1, isPlaceholderData: false, refetch: vi.fn() })
const montar = () => render(<ServicosDaProfissional me={me} />)

describe('Serviços da profissional — model', () => {
  it('duração, preço (B15), vezes (B2) e contagem', () => {
    expect([duracao(45), duracao(60), duracao(90)]).toEqual(['45 min', '1 h', '1 h 30 min'])
    expect([preco(90), preco(89.9)]).toEqual(['R$ 90', 'R$ 89,90'])
    expect([vezes(0), vezes(1), vezes(12)]).toEqual([null, 'feito 1 vez', 'feito 12 vezes'])
    expect(contagem(1, 1)).toBe('1 de 1 serviço do salão')
  })

  it('B12: resposta fora do schema é rejeitada', () => {
    expect(() => decodificarServicosProfissional({ servicos: [{ id: 'x' }], totalServicosSalao: 1 })).toThrow()
  })
})

describe('Serviços da profissional — tela', () => {
  it('lista com cabeçalho, cartões, selo de nunca feito e rodapé', () => {
    resultado = pronto({
      servicos: [
        { id: 'a', nome: 'Alisamento', precoBase: 89.9, duracaoMinutos: 90, totalExecucoes: 0 },
        { id: 'b', nome: 'Corte', precoBase: 90, duracaoMinutos: 45, totalExecucoes: 12 },
      ],
      totalServicosSalao: 8,
    })
    montar()
    expect(screen.getByRole('heading', { name: 'Serviços que você faz' })).toBeInTheDocument()
    expect(screen.getByText('2 de 8 serviços do salão')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByText('ainda não feito')).toBeInTheDocument()
    expect(screen.getByText('feito 12 vezes')).toBeInTheDocument()
    expect(screen.getByText('R$ 89,90')).toBeInTheDocument()
    expect(screen.getByText('R$ 90')).toBeInTheDocument()
    expect(screen.getByText('Para mudar seus serviços, fale com a gestora.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voltar para o Perfil' })).toHaveAttribute('href', '/profissional/perfil')
  })

  it('B1: sem habilitação mostra vazio e "0 de M"', () => {
    resultado = pronto({ servicos: [], totalServicosSalao: 5 })
    montar()
    expect(screen.getByText('Você ainda não tem serviços')).toBeInTheDocument()
    expect(screen.getByText('0 de 5 serviços do salão')).toBeInTheDocument()
  })

  it('B11: erro mostra mensagem e tentar de novo, nunca lista vazia', () => {
    resultado = { status: 'error', fetchStatus: 'idle', data: undefined, error: new Error('x'), dataUpdatedAt: 0, isPlaceholderData: false, refetch: vi.fn() }
    montar()
    expect(screen.getByText('Não foi possível carregar seus serviços')).toBeInTheDocument()
    expect(screen.queryByText('Você ainda não tem serviços')).toBeNull()
  })

  it('carregando não mostra contagem', () => {
    resultado = { status: 'pending', fetchStatus: 'fetching', data: undefined, error: null, dataUpdatedAt: 0, isPlaceholderData: false, refetch: vi.fn() }
    montar()
    expect(screen.queryByText(/serviços do salão/)).toBeNull()
  })

  it('B13, B14: nome longo limitado a 2 linhas e 40+ serviços sem paginação', () => {
    const longo = 'Coloração completa com mechas, tonalização e tratamento de reconstrução capilar'
    resultado = pronto({
      servicos: Array.from({ length: 42 }, (_, i) => ({ id: `s${i}`, nome: i ? `Serviço ${i}` : longo, precoBase: 50, duracaoMinutos: 30, totalExecucoes: 1 })),
      totalServicosSalao: 42,
    })
    montar()
    expect(screen.getAllByRole('listitem')).toHaveLength(42)
    expect(screen.getByText(longo)).toHaveClass('line-clamp-2')
  })
})
