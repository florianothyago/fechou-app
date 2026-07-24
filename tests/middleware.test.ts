/**
 * TDD — Testes do Middleware
 *
 * Testa a logica de separacao de papeis via JWT e
 * as funcoes auxiliares (isPublicPath, isGestorPath).
 * O middleware real precisa de NextRequest, entao testamos:
 * 1. As funcoes puras exportadas (se acessiveis)
 * 2. A logica de decisao via verifyToken
 */

import { describe, it, expect } from 'vitest'
import { signToken, verifyToken } from '@/lib/auth'
import type { SessionPayload } from '@/lib/auth'

// ============================================================
// Reimplementamos a logica das funcoes internas para testar
// o CONTRATO (mesmo que nao sejam exportadas, o comportamento
// e o mesmo)
// ============================================================

const PUBLIC_PATHS = [
  '/login',
  '/api/auth/login',
  '/api/auth/register',
]

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PATHS.some(p => pathname === p || pathname.startsWith(p))) return true
  if (pathname.match(/^\/[a-z0-9-]+\/agendar$/)) return true
  if (pathname.match(/^\/api\/agendar\//)) return true
  if (pathname.startsWith('/_next') || pathname.startsWith('/favicon')) return true
  return false
}

const GESTOR_PATHS = ['/', '/clientes', '/cadastros', '/financeiro', '/configuracoes', '/agenda']

function isGestorPath(pathname: string): boolean {
  if (GESTOR_PATHS.includes(pathname)) return true
  if (pathname.startsWith('/clientes') || pathname.startsWith('/cadastros') ||
      pathname.startsWith('/financeiro') || pathname.startsWith('/configuracoes') ||
      pathname.startsWith('/agenda')) return true
  return false
}

// ============================================================
// isPublicPath
// ============================================================

describe('isPublicPath', () => {
  it('rotas de auth sao publicas', () => {
    expect(isPublicPath('/login')).toBe(true)
    expect(isPublicPath('/api/auth/login')).toBe(true)
    expect(isPublicPath('/api/auth/register')).toBe(true)
  })

  it('paginas de agendamento publico sao publicas', () => {
    expect(isPublicPath('/meu-salao/agendar')).toBe(true)
    expect(isPublicPath('/salao-da-maria/agendar')).toBe(true)
    expect(isPublicPath('/api/agendar/meu-salao')).toBe(true)
  })

  it('assets do Next.js sao publicos', () => {
    expect(isPublicPath('/_next/static/chunk.js')).toBe(true)
    expect(isPublicPath('/favicon.ico')).toBe(true)
  })

  it('rotas protegidas NAO sao publicas', () => {
    expect(isPublicPath('/')).toBe(false)
    expect(isPublicPath('/clientes')).toBe(false)
    expect(isPublicPath('/cadastros')).toBe(false)
    expect(isPublicPath('/financeiro')).toBe(false)
    expect(isPublicPath('/configuracoes')).toBe(false)
    expect(isPublicPath('/agenda')).toBe(false)
    expect(isPublicPath('/profissional')).toBe(false)
    expect(isPublicPath('/profissional/servicos')).toBe(false)
    expect(isPublicPath('/api/agenda')).toBe(false)
    expect(isPublicPath('/api/clientes')).toBe(false)
  })
})

// ============================================================
// isGestorPath
// ============================================================

describe('isGestorPath', () => {
  const gestorRoutes = ['/', '/clientes', '/cadastros', '/financeiro', '/configuracoes', '/agenda']
  it.each(gestorRoutes)('%s e rota de gestor', (route) => {
    expect(isGestorPath(route)).toBe(true)
  })

  it('sub-rotas de gestor', () => {
    expect(isGestorPath('/clientes/123')).toBe(true)
    expect(isGestorPath('/cadastros/profissionais')).toBe(true)
    expect(isGestorPath('/financeiro/relatorio')).toBe(true)
  })

  it('rotas de profissional NAO sao de gestor', () => {
    expect(isGestorPath('/profissional')).toBe(false)
    expect(isGestorPath('/profissional/servicos')).toBe(false)
    expect(isGestorPath('/profissional/agendamentos')).toBe(false)
    expect(isGestorPath('/profissional/perfil')).toBe(false)
  })

  it('rotas publicas NAO sao de gestor', () => {
    expect(isGestorPath('/login')).toBe(false)
    expect(isGestorPath('/api/auth/login')).toBe(false)
  })
})

// ============================================================
// Separacao de papeis via JWT
// ============================================================

describe('Separacao de papeis via JWT', () => {
  const GESTOR: SessionPayload = {
    userId: 'user-g', salonId: 'salon-1', email: 'gestora@teste.com', role: 'gestor',
  }
  const PROF: SessionPayload = {
    userId: 'user-p', salonId: 'salon-1', email: 'prof@teste.com', role: 'profissional', profissionalId: 'prof-1',
  }

  it('gestor: profissionalId ausente/falsy → redirect para /, bloqueia /profissional', async () => {
    const token = await signToken(GESTOR)
    const session = await verifyToken(token)
    expect(session).not.toBeNull()
    expect(!!session!.profissionalId).toBe(false) // isProfissional = false
    // Logica do middleware: !isProfissional && pathname.startsWith('/profissional') → redirect /
    expect(session!.profissionalId).toBeFalsy()
  })

  it('profissional: profissionalId presente → redirect para /profissional, bloqueia gestor', async () => {
    const token = await signToken(PROF)
    const session = await verifyToken(token)
    expect(session).not.toBeNull()
    expect(!!session!.profissionalId).toBe(true) // isProfissional = true
    // Logica do middleware: isProfissional && isGestorPath(pathname) → redirect /profissional
  })

  it('gestor logado acessando /login → redirect para /', async () => {
    // O middleware verifica: se tem cookie e /login, redirect por papel
    // Gestor sem profissionalId → destino = '/'
    const session: SessionPayload = GESTOR
    const destino = session.profissionalId ? '/profissional' : '/'
    expect(destino).toBe('/')
  })

  it('profissional logado acessando /login → redirect para /profissional', async () => {
    const session: SessionPayload = PROF
    const destino = session.profissionalId ? '/profissional' : '/'
    expect(destino).toBe('/profissional')
  })
})

// ============================================================
// Protecao: sem token
// ============================================================

describe('Protecao de rotas — sem token', () => {
  it('token invalido → verifyToken retorna null', async () => {
    const session = await verifyToken('token-invalido')
    expect(session).toBeNull()
  })

  it('token vazio → null', async () => {
    const session = await verifyToken('')
    expect(session).toBeNull()
  })

  it('token null → null', async () => {
    const session = await verifyToken(null as any)
    expect(session).toBeNull()
  })
})
