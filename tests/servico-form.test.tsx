// @vitest-environment jsdom
/**
 * TDD — Testes do componente ServicoForm (fornecedor dropdown)
 *
 * Testa a UI isoladamente: renderização, interação e estados.
 */

import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { ServicoForm, ServicoFormData } from '@/components/servico-form'

afterEach(cleanup)

const PROFISSIONAIS = [
  { id: 'p1', nome: 'Joana' },
  { id: 'p2', nome: 'Carlos' },
]

const EMPTY_FORM: ServicoFormData = {
  id: '',
  nome: '',
  precoBase: 0,
  duracaoMinutos: 60,
  fornecedorId: '',
}

function renderForm(form = EMPTY_FORM, profs = PROFISSIONAIS, isDay = true, errors: string[] = []) {
  const onChange = vi.fn()
  const result = render(
    <ServicoForm form={form} onChange={onChange} profissionais={profs} isDay={isDay} errors={errors} />
  )
  return { onChange, ...result }
}

describe('ServicoForm — renderização básica', () => {
  it('renderiza campos nome, preco, duracao', () => {
    renderForm()
    expect(screen.getByTestId('servico-nome')).toBeInTheDocument()
    expect(screen.getByTestId('servico-preco')).toBeInTheDocument()
    expect(screen.getByTestId('servico-duracao')).toBeInTheDocument()
  })

  it('renderiza label "Fornecedor do Produto"', () => {
    renderForm()
    expect(screen.getByText(/Fornecedor do Produto/)).toBeInTheDocument()
  })

  it('renderiza o select de fornecedor', () => {
    renderForm()
    expect(screen.getByTestId('servico-fornecedor')).toBeInTheDocument()
  })
})

describe('ServicoForm — dropdown de Fornecedor', () => {
  it('tem opção "Salao (Fatia B = 0%)" como padrão', () => {
    renderForm()
    const select = screen.getByTestId('servico-fornecedor') as HTMLSelectElement
    expect(select.options[0].value).toBe('')
    expect(select.options[0].text).toContain('Salao')
  })

  it('lista todos os profissionais como opções', () => {
    renderForm()
    expect(screen.getByText('Joana')).toBeInTheDocument()
    expect(screen.getByText('Carlos')).toBeInTheDocument()
  })

  it('selecionar profissional dispara onChange com fornecedorId', () => {
    const { onChange } = renderForm()
    const select = screen.getByTestId('servico-fornecedor')

    fireEvent.change(select, { target: { value: 'p1' } })

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ fornecedorId: 'p1' })
    )
  })

  it('voltar para "Salao" dispara onChange com fornecedorId vazio', () => {
    const { onChange } = renderForm({
      ...EMPTY_FORM,
      fornecedorId: 'p2',
    })
    const select = screen.getByTestId('servico-fornecedor')

    fireEvent.change(select, { target: { value: '' } })

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ fornecedorId: '' })
    )
  })

  it('mostra hint quando profissional está selecionado', () => {
    renderForm({ ...EMPTY_FORM, fornecedorId: 'p1' })
    expect(screen.getByText(/Joana recebe a Fatia B/)).toBeInTheDocument()
  })

  it('NAO mostra hint quando "Salao" está selecionado', () => {
    renderForm({ ...EMPTY_FORM, fornecedorId: '' })
    expect(screen.queryByText(/recebe a Fatia B/)).not.toBeInTheDocument()
  })

  it('sem profissionais → só mostra opção Salão', () => {
    renderForm(EMPTY_FORM, [])
    const select = screen.getByTestId('servico-fornecedor') as HTMLSelectElement
    expect(select.options.length).toBe(1)
    expect(select.options[0].text).toContain('Salao')
  })
})

describe('ServicoForm — validações visuais', () => {
  it('mostra errors quando passados', () => {
    renderForm(EMPTY_FORM, PROFISSIONAIS, true, ['Nome obrigatorio', 'Preco deve ser maior que zero'])
    expect(screen.getByText('Nome obrigatorio')).toBeInTheDocument()
    expect(screen.getByText('Preco deve ser maior que zero')).toBeInTheDocument()
  })

  it('sem errors → nao mostra nada de erro', () => {
    renderForm(EMPTY_FORM, PROFISSIONAIS, true, [])
    expect(screen.queryByText('obrigatorio')).not.toBeInTheDocument()
  })
})