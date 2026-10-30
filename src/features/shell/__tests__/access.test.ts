import { describe, expect, it } from 'vitest'

import {
  atalhosTopoCelular,
  barraCelular,
  barraLateral,
  ehTelaComMoldura,
  papelPodeVer,
  rotaAtiva,
  ROTAS,
} from '../access'

const rotulos = (itens: readonly { label: string }[]) => itens.map((i) => i.label)

describe('navegação por papel', () => {
  it('gestora no celular: Agenda · Clientes · [Início] · Mensagens · Financeiro', () => {
    const b = barraCelular('gestor')
    expect(rotulos(b.esquerda)).toEqual(['Agenda', 'Clientes'])
    expect(b.centro.label).toBe('Início')
    expect(rotulos(b.direita)).toEqual(['Mensagens', 'Financeiro'])
    expect(rotulos(atalhosTopoCelular('gestor'))).toEqual(['Cadastros', 'Configurações'])
  })

  it('profissional no celular: barra própria, sem Clientes nem Financeiro', () => {
    const b = barraCelular('profissional')
    const todos = rotulos([...b.esquerda, b.centro, ...b.direita])
    expect(todos).toEqual(['Agenda', 'Ganhos', 'Início', 'Histórico', 'Perfil'])
    expect(b.centro.href).toBe('/profissional')
    expect(atalhosTopoCelular('profissional')).toEqual([])
  })

  it('recepcionista no celular não tem Financeiro, Cadastros nem Configurações', () => {
    const b = barraCelular('recepcionista')
    const todos = rotulos([...b.esquerda, b.centro, ...b.direita, ...atalhosTopoCelular('recepcionista')])
    expect(todos).not.toContain('Financeiro')
    expect(todos).not.toContain('Cadastros')
    expect(todos).not.toContain('Configurações')
  })

  it('barra lateral: gestora completa; recepcionista sem Financeiro, Cadastros e Configurações', () => {
    expect(rotulos(barraLateral('gestor'))).toEqual(['Início', 'Agenda', 'Clientes', 'Mensagens', 'Financeiro', 'Cadastros', 'Configurações'])
    expect(rotulos(barraLateral('recepcionista'))).toEqual(['Início', 'Agenda', 'Clientes', 'Mensagens'])
  })

  it('item sem tela real não tem href (vira "em breve", nunca link quebrado)', () => {
    expect(ROTAS.mensagens.href).toBeNull()
    expect(ROTAS.ganhos.href).toBe('/profissional/ganhos')
    for (const papel of ['gestor', 'recepcionista', 'profissional'] as const) {
      const b = barraCelular(papel)
      for (const item of [...b.esquerda, b.centro, ...b.direita, ...barraLateral(papel)]) {
        if (item.href) expect(item.href).toMatch(/^\/(?:$|[a-z])/)
      }
    }
  })
})

describe('rotas da moldura', () => {
  it('só telas autenticadas ganham moldura', () => {
    for (const p of ['/', '/agenda', '/clientes', '/financeiro', '/cadastros', '/configuracoes', '/profissional', '/profissional/perfil', '/dashboard']) {
      expect(ehTelaComMoldura(p), p).toBe(true)
    }
    for (const p of ['/login', '/aceitar-convite', '/onboarding', '/dev/kit', '/salao-teste/agendar', '/salao-teste/reagendar/abc', '/agenda/agendar']) {
      expect(ehTelaComMoldura(p), p).toBe(false)
    }
  })

  it('recepcionista não vê rota de dinheiro nem de cadastro', () => {
    for (const p of ['/financeiro', '/cadastros', '/configuracoes', '/dashboard', '/profissional']) {
      expect(papelPodeVer('recepcionista', p), p).toBe(false)
    }
    for (const p of ['/', '/agenda', '/clientes']) expect(papelPodeVer('recepcionista', p), p).toBe(true)
  })

  it('profissional só vê o portal; gestora vê tudo menos o portal', () => {
    expect(papelPodeVer('profissional', '/profissional/servicos')).toBe(true)
    expect(papelPodeVer('profissional', '/')).toBe(false)
    expect(papelPodeVer('profissional', '/financeiro')).toBe(false)
    expect(papelPodeVer('gestor', '/financeiro')).toBe(true)
    expect(papelPodeVer('gestor', '/profissional')).toBe(false)
  })

  it('item ativo: Início só na raiz; os demais por prefixo de segmento', () => {
    expect(rotaAtiva(ROTAS.inicio, '/')).toBe(true)
    expect(rotaAtiva(ROTAS.inicio, '/agenda')).toBe(false)
    expect(rotaAtiva(ROTAS.agenda, '/agenda/')).toBe(true)
    expect(rotaAtiva(ROTAS.clientes, '/clientes/123')).toBe(true)
    expect(rotaAtiva(ROTAS.inicioProfissional, '/profissional/perfil')).toBe(false)
    expect(rotaAtiva(ROTAS.perfil, '/profissional/perfil')).toBe(true)
    expect(rotaAtiva(ROTAS.mensagens, '/mensagens')).toBe(false)
  })
})
