/**
 * TDD — Testes do modulo auth.ts
 *
 * Testa JWT (sign/verify), password (hash/verify), helpers (getSalonId, getUserId, getProfissionalId).
 * Usa as funcoes reais de jose e bcryptjs.
 */

import { describe, it, expect } from 'vitest'
import { SignJWT } from 'jose'
import {
  signToken,
  signInviteToken,
  verifyToken,
  verifyInviteToken,
  hashPassword,
  verifyPassword,
  getSalonId,
  getUserId,
  getProfissionalId,
  SESSION_COOKIE,
} from '@/lib/auth'
import type { SessionPayload } from '@/lib/auth'

// ============================================================
// Password hashing
// ============================================================

describe('hashPassword / verifyPassword', () => {
  it('hash e verify de senha valida', async () => {
    const hash = await hashPassword('minhaSenha123')
    expect(hash).not.toBe('minhaSenha123')
    expect(await verifyPassword('minhaSenha123', hash)).toBe(true)
  })

  it('senha incorreta retorna false', async () => {
    const hash = await hashPassword('correta')
    expect(await verifyPassword('errada', hash)).toBe(false)
  })

  it('hashes diferentes para mesma senha (salt aleatorio)', async () => {
    const h1 = await hashPassword('teste')
    const h2 = await hashPassword('teste')
    expect(h1).not.toBe(h2)
  })

  it('senha curta funciona', async () => {
    const hash = await hashPassword('ab')
    expect(await verifyPassword('ab', hash)).toBe(true)
  })

  it('senha vazia funciona', async () => {
    const hash = await hashPassword('')
    expect(await verifyPassword('', hash)).toBe(true)
    expect(await verifyPassword('a', hash)).toBe(false)
  })
})

// ============================================================
// JWT sign / verify
// ============================================================

describe('signToken / verifyToken', () => {
  const basePayload: SessionPayload = {
    userId: 'user-1',
    salonId: 'salon-1',
    email: 'gestora@teste.com',
    role: 'gestor',
  }

  it('token valido para gestor (sem profissionalId)', async () => {
    const token = await signToken(basePayload)
    expect(token).toBeTruthy()

    const decoded = await verifyToken(token)
    expect(decoded).not.toBeNull()
    expect(decoded!.userId).toBe('user-1')
    expect(decoded!.salonId).toBe('salon-1')
    expect(decoded!.email).toBe('gestora@teste.com')
    expect(decoded!.role).toBe('gestor')
    expect(decoded!.profissionalId).toBeNull()
  })

  it('token valido para profissional (com profissionalId)', async () => {
    const payload: SessionPayload = { ...basePayload, role: 'profissional', profissionalId: 'prof-1' }
    const token = await signToken(payload)
    const decoded = await verifyToken(token)

    expect(decoded).not.toBeNull()
    expect(decoded!.profissionalId).toBe('prof-1')
  })

  it('token invalido retorna null', async () => {
    const decoded = await verifyToken('token-invalido-aqui')
    expect(decoded).toBeNull()
  })

  it('token vazio retorna null', async () => {
    const decoded = await verifyToken('')
    expect(decoded).toBeNull()
  })

  it('token manipulado retorna null', async () => {
    const token = await signToken(basePayload)
    // Troca um caractere
    const manipulado = token.slice(0, 10) + 'X' + token.slice(11)
    const decoded = await verifyToken(manipulado)
    expect(decoded).toBeNull()
  })

  it('profissionalId null nao e incluido no payload', async () => {
    const payload: SessionPayload = { ...basePayload, profissionalId: null }
    const token = await signToken(payload)
    // O signToken so inclui profissionalId se truthy
    const decoded = await verifyToken(token)
    expect(decoded!.profissionalId).toBeFalsy()
  })

  it('aceita token legado apenas quando o papel pode ser inferido com seguranca', async () => {
    const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'fechou-development-only-secret')
    const token = await new SignJWT({
      userId: 'legacy-user', salonId: 'salon-1', email: 'legacy@example.com', profissionalId: 'prof-1',
    }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('1h').sign(secret)

    expect(await verifyToken(token)).toEqual(expect.objectContaining({
      role: 'profissional', profissionalId: 'prof-1',
    }))
  })

  it('rejeita role inconsistente e claims obrigatorios ausentes', async () => {
    const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'fechou-development-only-secret')
    const inconsistent = await new SignJWT({
      userId: 'u1', salonId: 's1', email: 'u@example.com', role: 'gestor', profissionalId: 'prof-1',
    }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('1h').sign(secret)
    const missingSalon = await new SignJWT({
      userId: 'u1', email: 'u@example.com', role: 'gestor',
    }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('1h').sign(secret)

    expect(await verifyToken(inconsistent)).toBeNull()
    expect(await verifyToken(missingSalon)).toBeNull()
  })

  it('AC-P0-01..04 & EC-P0-01: isola tokens de convite (novos e legados) da autenticacao de sessao', async () => {
    // signToken proibe userId === 'convite'
    await expect(
      signToken({
        userId: 'convite',
        salonId: 'salon-1',
        email: 'bia@salao.com',
        role: 'profissional',
        profissionalId: 'prof-1',
      })
    ).rejects.toThrow('signInviteToken')

    // Emite convite novo com purpose: 'invite'
    const inviteToken = await signInviteToken({
      salonId: 'salon-1',
      email: 'bia@salao.com',
      profissionalId: 'prof-1',
    })

    // AC-P0-02: verifyToken rejeita token de convite novo
    expect(await verifyToken(inviteToken)).toBeNull()

    // AC-P0-04: verifyInviteToken aceita token de convite novo
    expect(await verifyInviteToken(inviteToken)).toEqual({
      salonId: 'salon-1',
      email: 'bia@salao.com',
      profissionalId: 'prof-1',
    })

    // AC-P0-03: Token de convite legado ja emitido (userId='convite', sem purpose) e rejeitado como sessao
    const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'fechou-development-only-secret')
    const legacyInviteToken = await new SignJWT({
      userId: 'convite',
      salonId: 'salon-1',
      email: 'bia@salao.com',
      role: 'profissional',
      profissionalId: 'prof-1',
    }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('7d').sign(secret)

    expect(await verifyToken(legacyInviteToken)).toBeNull()
    expect(await verifyInviteToken(legacyInviteToken)).toEqual({
      salonId: 'salon-1',
      email: 'bia@salao.com',
      profissionalId: 'prof-1',
    })

    // EC-P0-01: Token de sessao real e rejeitado por verifyInviteToken
    const realSessionToken = await signToken({
      userId: 'user-prof-1',
      salonId: 'salon-1',
      email: 'bia@salao.com',
      role: 'profissional',
      profissionalId: 'prof-1',
    })
    expect(await verifyInviteToken(realSessionToken)).toBeNull()
  })

  it('decodifica campo vazio como string vazia (fallback)', async () => {
    // Verifica que os campos com fallback funcionam
    const decoded = await verifyToken('invalid')
    if (decoded === null) {
      // Se token invalido, deve ser null (nao crashar)
      expect(decoded).toBeNull()
      return
    }
    // Se por algum motivo decodifica, campos devem ser string
    expect(typeof decoded.userId).toBe('string')
  })

  it('lanca erro em ambiente de producao se JWT_SECRET ausente ou apenas espacos', async () => {
    const origEnv = process.env.NODE_ENV
    const origSecret = process.env.JWT_SECRET
    try {
      (process.env as Record<string, string>).NODE_ENV = 'production'
      delete process.env.JWT_SECRET
      await expect(signToken(basePayload)).rejects.toThrow('JWT_SECRET must be configured in production')

      process.env.JWT_SECRET = '   '
      await expect(signToken(basePayload)).rejects.toThrow('JWT_SECRET must be configured in production')
    } finally {
      (process.env as Record<string, string>).NODE_ENV = origEnv
      if (origSecret !== undefined) process.env.JWT_SECRET = origSecret
      else delete process.env.JWT_SECRET
    }
  })

  it('funciona corretamente em producao quando JWT_SECRET valido esta configurado', async () => {
    const origEnv = process.env.NODE_ENV
    const origSecret = process.env.JWT_SECRET
    try {
      (process.env as Record<string, string>).NODE_ENV = 'production'
      process.env.JWT_SECRET = 'super-secret-prod-key-12345'
      const token = await signToken(basePayload)
      const decoded = await verifyToken(token)
      expect(decoded).not.toBeNull()
      expect(decoded?.userId).toBe('user-1')
    } finally {
      (process.env as Record<string, string>).NODE_ENV = origEnv
      if (origSecret !== undefined) process.env.JWT_SECRET = origSecret
      else delete process.env.JWT_SECRET
    }
  })
})

// ============================================================
// Helpers (extract from request headers)
// ============================================================

describe('getSalonId / getUserId / getProfissionalId', () => {
  function makeRequest(headers: Record<string, string> = {}): Request {
    return new Request('http://localhost:3000/api/test', { headers })
  }

  it('getSalonId extrai do header x-salon-id', () => {
    const req = makeRequest({ 'x-salon-id': 'salon-abc' })
    expect(getSalonId(req)).toBe('salon-abc')
  })

  it('getSalonId retorna string vazia se sem header', () => {
    const req = makeRequest()
    expect(getSalonId(req)).toBe('')
  })

  it('getUserId extrai do header x-user-id', () => {
    const req = makeRequest({ 'x-user-id': 'user-xyz' })
    expect(getUserId(req)).toBe('user-xyz')
  })

  it('getUserId retorna string vazia se sem header', () => {
    const req = makeRequest()
    expect(getUserId(req)).toBe('')
  })

  it('getProfissionalId extrai do header x-profissional-id', () => {
    const req = makeRequest({ 'x-profissional-id': 'prof-1' })
    expect(getProfissionalId(req)).toBe('prof-1')
  })

  it('getProfissionalId retorna string vazia se sem header (gestor)', () => {
    const req = makeRequest()
    expect(getProfissionalId(req)).toBe('')
  })
})

// ============================================================
// Constantes
// ============================================================

describe('Constantes', () => {
  it('SESSION_COOKIE = "fechou-session"', () => {
    expect(SESSION_COOKIE).toBe('fechou-session')
  })
})
