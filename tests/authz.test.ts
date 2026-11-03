import { describe, expect, it } from 'vitest'
import { isAllowed, requiredAccess } from '@/lib/authz'

describe('authorization boundaries', () => {
  it('mantem somente os contratos publicos conhecidos e por metodo', () => {
    expect(requiredAccess('/salao-da-maria/agendar', 'GET')).toBe('public')
    expect(requiredAccess('/api/agendar/salao-da-maria', 'POST')).toBe('public')
    expect(requiredAccess('/api/agenda/publica', 'GET')).toBe('public')
    expect(requiredAccess('/api/agenda/disponibilidade', 'GET')).toBe('public')
    expect(requiredAccess('/api/health', 'GET')).toBe('public')
    expect(requiredAccess('/api/agenda/disponibilidade', 'POST')).toBe('deny')
    expect(requiredAccess('/api/auth/me', 'GET')).toBe('authenticated')
    expect(requiredAccess('/api/atendimentos/a1/fechamento', 'GET')).toBe('authenticated')
    expect(isAllowed('/api/atendimentos/a1/fechamento', 'GET', 'profissional')).toBe(true)
    expect(isAllowed('/api/atendimentos/a1/fechamento', 'GET', 'gestor')).toBe(true)
    expect(requiredAccess('/api/atendimentos/a1/fechamento', 'POST')).toBe('deny')
    expect(requiredAccess('/api/atendimentos/previa', 'POST')).toBe('authenticated')
    expect(isAllowed('/api/atendimentos/previa', 'POST', 'profissional')).toBe(true)
    expect(isAllowed('/api/atendimentos/previa', 'POST', 'gestor')).toBe(true)
    expect(requiredAccess('/api/atendimentos/previa', 'GET')).toBe('deny')
    expect(isAllowed('/api/atendimentos/previa', 'POST', 'recepcionista')).toBe(true)
    expect(isAllowed('/api/atendimentos/fechar', 'POST', 'recepcionista')).toBe(true)
    expect(isAllowed('/api/atendimentos/a1/fechamento', 'GET', 'recepcionista')).toBe(true)
    expect(isAllowed('/api/atendimentos/inventada', 'POST', 'recepcionista')).toBe(false)
  })

  it('profissional fica restrito ao namespace profissional e auth compartilhada', () => {
    expect(isAllowed('/profissional/agendamentos', 'GET', 'profissional')).toBe(true)
    expect(isAllowed('/api/profissional/agenda', 'GET', 'profissional')).toBe(true)
    expect(isAllowed('/api/auth/me', 'GET', 'profissional')).toBe(true)
    expect(isAllowed('/api/agenda', 'GET', 'profissional')).toBe(false)
    expect(isAllowed('/clientes', 'GET', 'profissional')).toBe(false)
  })

  it('gestor acessa rotas gerenciais, mas nao rotas profissionais', () => {
    expect(isAllowed('/api/financeiro/parcerias', 'GET', 'gestor')).toBe(true)
    expect(isAllowed('/api/financeiro/parcerias', 'GET', 'profissional')).toBe(false)
    expect(isAllowed('/api/financeiro/parcerias', 'GET', 'recepcionista')).toBe(false)
    expect(isAllowed('/agenda', 'GET', 'gestor')).toBe(true)
    expect(isAllowed('/api/agenda', 'POST', 'gestor')).toBe(true)
    expect(isAllowed('/api/configuracoes', 'PUT', 'gestor')).toBe(true)
    expect(isAllowed('/api/profissional/agenda', 'GET', 'gestor')).toBe(false)
    expect(isAllowed('/profissional', 'GET', 'gestor')).toBe(false)
  })

  it('nega rotas, subrotas e metodos desconhecidos por padrao', () => {
    expect(requiredAccess('/api/debug', 'GET')).toBe('deny')
    expect(requiredAccess('/api/agenda/inventada', 'GET')).toBe('deny')
    expect(requiredAccess('/relatorio-secreto', 'GET')).toBe('deny')
    expect(requiredAccess('/api/clientes', 'DELETE')).toBe('deny')
  })
})
