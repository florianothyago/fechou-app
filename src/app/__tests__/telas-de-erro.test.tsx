// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import ErroDaAreaLogada from '../(logado)/error'
import ErroDaAreaPublica from '../(publico)/error'
import ErroDaPagina from '../error'
import ErroGeral from '../global-error'
import NaoEncontrada from '../not-found'

// A folha de estilos passa pelo Tailwind no build; aqui só interessa o conteúdo.
vi.mock('../globals.css', () => ({}))
afterEach(cleanup)
const erro = new Error('Cliente fictícia: telefone 47999990000')

describe('telas de erro (THY-60)', () => {
  it('erro de página: português, sem a mensagem técnica, com tentar de novo e voltar ao início', () => {
    const reset = vi.fn()
    render(<ErroDaPagina error={erro} reset={reset} />)
    expect(screen.getByRole('heading', { name: 'Algo deu errado' })).toBeTruthy()
    expect(document.body.textContent).not.toContain('47999990000')
    expect(screen.getByRole('link', { name: 'Voltar ao início' }).getAttribute('href')).toBe('/')
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(reset).toHaveBeenCalledOnce()
  })

  it('cada área tem a própria tela de erro, para manter o documento, a fonte e o menu dela', () => {
    expect(ErroDaAreaLogada).toBe(ErroDaPagina)
    expect(ErroDaAreaPublica).toBe(ErroDaPagina)
  })

  it('fora das áreas não há layout: as telas carregam os estilos por conta própria', () => {
    for (const arquivo of ['error', 'not-found', 'global-error']) {
      expect(readFileSync(`src/app/${arquivo}.tsx`, 'utf8')).toContain("import './globals.css'")
    }
  })

  it('página não encontrada: português e volta ao início', () => {
    render(<NaoEncontrada />)
    expect(screen.getByRole('heading', { name: 'Página não encontrada' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar ao início' }).getAttribute('href')).toBe('/')
  })

  it('erro geral: documento em pt-BR com tentar de novo e sem a mensagem técnica', () => {
    const html = renderToStaticMarkup(<ErroGeral error={erro} reset={() => {}} />)
    expect(html).toContain('<html lang="pt-BR"')
    expect(html).toContain('Tentar de novo')
    expect(html).not.toContain('47999990000')
  })
})
