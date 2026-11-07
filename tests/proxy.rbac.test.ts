import { NextRequest } from 'next/server'
import { SignJWT } from 'jose'
import { beforeEach, describe, expect, it, vi } from 'vitest'
const findUser = vi.hoisted(() => vi.fn())
vi.mock('@/lib/db', () => ({ db: { usuario: { findUnique: findUser } } }))
import { proxy, config } from '@/proxy'
import { signInviteToken, signToken } from '@/lib/auth'
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server'

function request(path: string, token?: string, headers: Record<string, string> = {}) {
  const req = new NextRequest(`http://localhost:3000${path}`, { headers })
  if (token) req.cookies.set('fechou-session', token)
  return req
}

describe('proxy authorization responses', () => {
  beforeEach(() => {
    findUser.mockReset().mockResolvedValue({ salonId:'s1', papel:'gestor', profissionalId:null, sessoesValidasDesde:null, profissional:null })
  })
  it('aplica o proxy a rotas protegidas mesmo quando terminam em extensão de arquivo', () => {
    for (const url of ['/api/financeiro/relatorio.json', '/api/clientes/foto.png', '/financeiro/relatorio.svg', '/api/saldos']) {
      expect(unstable_doesMiddlewareMatch({config,nextConfig:{},url}), url).toBe(true)
    }
    for (const url of ['/favicon.ico','/icon-192.png','/manifest.json','/brand/fechou-logo.png','/_next/static/app.js']) {
      expect(unstable_doesMiddlewareMatch({config,nextConfig:{},url}), url).toBe(false)
    }
  })

  it('retorna 401 para API protegida sem sessao', async () => {
    const response = await proxy(request('/api/clientes'))
    expect(response.status).toBe(401)
  })

  it('retorna 403 para papel errado e para API desconhecida autenticada', async () => {
    findUser.mockResolvedValue({ salonId:'s1', papel:'profissional', profissionalId:'p1', sessoesValidasDesde:null, profissional:{ativo:true,salonId:'s1'} })
    const profissional = await signToken({
      userId: 'u1', salonId: 's1', email: 'p@example.com', role: 'profissional', profissionalId: 'p1',
    })
    expect((await proxy(request('/api/clientes', profissional))).status).toBe(403)
    expect((await proxy(request('/api/desconhecida', profissional))).status).toBe(403)
  })

  it('AC-P0-02 & AC-P0-03: rejeita com 401 token de convite novo (purpose=invite) e legado (userId=convite) usado como sessao', async () => {
    const inviteToken = await signInviteToken({
      salonId: 's1',
      email: 'p@example.com',
      profissionalId: 'p1',
    })
    expect((await proxy(request('/api/profissional/me', inviteToken))).status).toBe(401)

    const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'fechou-development-only-secret')
    const legacyInviteToken = await new SignJWT({
      userId: 'convite',
      salonId: 's1',
      email: 'p@example.com',
      role: 'profissional',
      profissionalId: 'p1',
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setExpirationTime('7d')
      .sign(secret)

    expect((await proxy(request('/api/profissional/me', legacyInviteToken))).status).toBe(401)
  })

  it('remove headers internos recebidos antes de injetar a sessao', async () => {
    const gestor = await signToken({ userId: 'u1', salonId: 's1', email: 'g@example.com', role: 'gestor' })
    const response = await proxy(request('/api/clientes', gestor, {
      'x-salon-id': 'forjado', 'x-user-id': 'forjado', 'x-user-email': 'forjado',
      'x-profissional-id': 'forjado', 'x-user-role': 'profissional',
      'x-session-version': 'forjada',
    }))
    const forwarded = response.headers.get('x-middleware-request-x-salon-id')
    expect(forwarded).toBe('s1')
    expect(response.headers.get('x-middleware-request-x-profissional-id')).toBeNull()
    expect(response.headers.get('x-middleware-request-x-user-role')).toBe('gestor')
    expect(response.headers.get('x-middleware-request-x-user-id')).toBe('u1')
    expect(response.headers.get('x-middleware-request-x-user-email')).toBe('g@example.com')
    expect(response.headers.get('x-middleware-request-x-session-version')).toBe('0')
    expect(findUser).toHaveBeenCalledWith(expect.objectContaining({where:{id:'u1'}}))
  })

  it('remove headers internos em rota publica e preserva outros headers', async () => {
    const response = await proxy(request('/api/health', undefined, {
      'x-salon-id': 'forjado', 'x-user-id': 'forjado', 'x-user-email': 'forjado',
      'x-user-role': 'forjado', 'x-profissional-id': 'forjado', 'x-outro': 'mantido',
      'x-session-version': 'forjada',
    }))
    for (const header of ['x-salon-id', 'x-user-id', 'x-user-email', 'x-user-role', 'x-profissional-id', 'x-session-version']) {
      expect(response.headers.get(`x-middleware-request-${header}`)).toBeNull()
    }
    expect(response.headers.get('x-middleware-request-x-outro')).toBe('mantido')
  })

  it('injeta profissionalId da sessao em vez do header recebido', async () => {
    findUser.mockResolvedValue({ salonId:'s1', papel:'profissional', profissionalId:'p1', sessoesValidasDesde:null, profissional:{ativo:true,salonId:'s1'} })
    const token = await signToken({
      userId: 'u1', salonId: 's1', email: 'p@example.com', role: 'profissional', profissionalId: 'p1',
    })
    const response = await proxy(request('/api/profissional/me', token, { 'x-profissional-id': 'forjado' }))
    expect(response.headers.get('x-middleware-request-x-profissional-id')).toBe('p1')
  })
})
