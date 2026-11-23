import { describe, it, expect } from 'vitest'
import { signToken, verifyToken, signInviteToken, verifyInviteToken } from '@/lib/auth'
import { isAllowed } from '@/lib/authz'
import { extractTenantContext } from '@/shared/http/tenant-context'

describe('recepcionista v3', () => {
 it('distingue sessao de convite sem profissional', async () => {
  const session = await signToken({userId:'u',salonId:'s',email:'r@example.com',role:'recepcionista'})
  expect((await verifyToken(session))?.role).toBe('recepcionista')
  const invite = await signInviteToken({salonId:'s',email:'r@example.com',role:'recepcionista'})
  expect(await verifyToken(invite)).toBeNull()
  expect(await verifyInviteToken(invite)).toMatchObject({role:'recepcionista'})
 })
 it('aceita contexto sem vinculo e restringe rotas', () => {
  expect(extractTenantContext(new Request('http://localhost', {headers:{'x-user-id':'u','x-salon-id':'s','x-user-role':'recepcionista'}})).role).toBe('recepcionista')
  expect(isAllowed('/api/agenda','POST','recepcionista')).toBe(true)
  expect(isAllowed('/api/clientes','GET','recepcionista')).toBe(true)
  expect(isAllowed('/api/atendimentos/fechar','POST','recepcionista')).toBe(true)
  expect(isAllowed('/api/crm/fila','GET','recepcionista')).toBe(true)
  expect(isAllowed('/api/agenda-grid','GET','recepcionista')).toBe(true)
  expect(isAllowed('/api/financeiro/movimentos','GET','recepcionista')).toBe(false)
  expect(isAllowed('/api/configuracoes','GET','recepcionista')).toBe(false)
 })
})

import { assertActiveIdentity } from '@/modules/identidade/domain/IdentityPolicy'
import { projetarPara } from '@/modules/identidade/application/projetar-para'
it('compara papel persistido e omite dados financeiros', () => {
 const ctx={userId:'u',salonId:'s',role:'recepcionista' as const,profissionalId:null}
 const snapshot={userId:'u',salonId:'s',papel:'recepcionista',profissionalId:null,professionalSalonId:null,professionalActive:null}
 expect(()=>assertActiveIdentity(ctx,snapshot)).not.toThrow()
 expect(()=>assertActiveIdentity(ctx,{...snapshot,papel:'gestor'})).toThrow()
 for (const papel of ['recepcionista','profissional'] as const) {
  const result=projetarPara(papel,{nome:'A',divisao:{salao:1},saldoSalao:3,totalGasto:5})
  expect(result).not.toHaveProperty('divisao')
  expect(result).not.toHaveProperty('saldoSalao')
  expect(result).not.toHaveProperty('totalGasto')
 }
})

import { IdentidadeUseCases } from '@/modules/identidade/application/use-cases/IdentidadeUseCases'
import { identityCrypto } from '@/modules/identidade/infrastructure/JosePasswordService'
import { proxy } from '@/proxy'
import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { vi } from 'vitest'
it('convite de recepcionista cria usuário com papel persistido e não serve como sessão', async () => {
 let created: Record<string, unknown> | undefined
 const tx = {
  salon: async () => ({id:'s'}), emailTaken: async () => false,
  insertReceptionistUser: async (data: Record<string, unknown>) => {
   created = { ...data, id:'u',salonId:'s',papel:'recepcionista',profissionalId:null }
   return created
  },
 }
 const repo = {userByEmail: async () => null, inviteIssuerCutoff: async () => ({ sessoesValidasDesde: null }), salon: async () => ({id:'s',nome:'Salão',slug:'s'}), identityUnitOfWork: () => ({run: (fn: (transaction: typeof tx) => unknown) => fn(tx)})}
 const useCases = new IdentidadeUseCases(repo as never, identityCrypto)
 const ctx = {userId:'g',salonId:'s',role:'gestor' as const,profissionalId:null}
 const invite = await useCases.inviteReceptionist(ctx,{email:'r@example.com'})
 expect(await verifyToken(invite.token)).toBeNull()
 const result = await useCases.acceptInvite({token:invite.token,nome:'Recepção',senha:'abcdef'})
 expect(created).toMatchObject({papel:'recepcionista',profissionalId:null})
 expect((await verifyToken(result.sessionToken))?.role).toBe('recepcionista')
})
it('proxy encaminha operações v3 da recepção e bloqueia dados financeiros e configurações', async () => {
 const spy = vi.spyOn(db.usuario, 'findUnique').mockResolvedValue({
  id: 'u', salonId: 's', papel: 'recepcionista', profissionalId: null, sessoesValidasDesde: null, profissional: null,
 } as never)
 try {
  const token = await signToken({userId:'u',salonId:'s',email:'r@example.com',role:'recepcionista',sessionVersion:'0'})
  for (const path of ['/api/financeiro/movimentos','/api/configuracoes']) {
   const req = new NextRequest(`http://localhost${path}`,{method:path.includes('/fechar')?'POST':'GET'})
   req.cookies.set('fechou-session',token)
   expect((await proxy(req)).status).toBe(403)
  }
  for (const [path,method] of [['/api/clientes','GET'],['/api/atendimentos/fechar','POST'],['/api/crm/fila','GET']] as const) {
   const req=new NextRequest(`http://localhost${path}`,{method});req.cookies.set('fechou-session',token)
   const res=await proxy(req);expect(res.status).toBe(200);expect(res.headers.get('x-middleware-request-x-user-role')).toBe('recepcionista')
  }
  const req = new NextRequest('http://localhost/api/agenda-grid')
  req.cookies.set('fechou-session',token)
  expect((await proxy(req)).status).toBe(200)
 } finally {
  spy.mockRestore()
 }
})

import { AgendaUseCases } from '@/modules/agenda/application/use-cases/AgendaUseCases'
it('no-show é permitido para recepcionista e adicional continua restrito', async () => {
 const repo = { change: async () => ({ok:true}) }
 const agenda = new AgendaUseCases(repo as never)
 const actor = {actorId:'u',salonId:'s',role:'recepcionista' as const,profissionalId:null}
 await expect(agenda.change(actor,'no-show',{agendamentoId:'a'},'op')).resolves.toEqual({ok:true})
 expect(() => agenda.change(actor,'adicional',{agendamentoId:'a'},'op')).toThrow()
})
