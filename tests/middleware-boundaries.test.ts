import { NextRequest } from 'next/server'
import { SignJWT } from 'jose'
import { describe, expect, it } from 'vitest'
import { middleware } from '@/middleware'
import { signInviteToken, signToken } from '@/lib/auth'

function request(path: string, token?: string, headers: Record<string, string> = {}) {
  const req = new NextRequest(`http://localhost:3000${path}`, { headers })
  if (token) req.cookies.set('fechou-session', token)
  return req
}

describe('middleware authorization responses', () => {
  it('retorna 401 para API protegida sem sessao', async () => {
    const response = await middleware(request('/api/clientes'))
    expect(response.status).toBe(401)
  })

  it('retorna 403 para papel errado e para API desconhecida autenticada', async () => {
    const profissional = await signToken({
      userId: 'u1', salonId: 's1', email: 'p@example.com', role: 'profissional', profissionalId: 'p1',
    })
    expect((await middleware(request('/api/clientes', profissional))).status).toBe(403)
    expect((await middleware(request('/api/desconhecida', profissional))).status).toBe(403)
  })

  it('AC-P0-02 & AC-P0-03: rejeita com 401 token de convite novo (purpose=invite) e legado (userId=convite) usado como sessao', async () => {
    const inviteToken = await signInviteToken({
      salonId: 's1',
      email: 'p@example.com',
      profissionalId: 'p1',
    })
    expect((await middleware(request('/api/profissional/me', inviteToken))).status).toBe(401)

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

    expect((await middleware(request('/api/profissional/me', legacyInviteToken))).status).toBe(401)
  })

  it('remove headers internos recebidos antes de injetar a sessao', async () => {
    const gestor = await signToken({ userId: 'u1', salonId: 's1', email: 'g@example.com', role: 'gestor' })
    const response = await middleware(request('/api/clientes', gestor, {
      'x-salon-id': 'forjado', 'x-profissional-id': 'forjado', 'x-user-role': 'profissional',
    }))
    const forwarded = response.headers.get('x-middleware-request-x-salon-id')
    expect(forwarded).toBe('s1')
    expect(response.headers.get('x-middleware-request-x-profissional-id')).toBeNull()
    expect(response.headers.get('x-middleware-request-x-user-role')).toBe('gestor')
  })
})

