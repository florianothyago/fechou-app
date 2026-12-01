import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { randomUUID } from 'node:crypto'
import { SignJWT } from 'jose'
import { identityCrypto } from '@/modules/identidade/infrastructure/JosePasswordService'
import { GET as events } from '@/app/api/eventos/route'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { hashPassword, verifyToken } from '@/lib/auth'
import { POST as login } from '@/app/api/auth/login/route'
import { POST as resetLink } from '@/app/api/profissionais/redefinir-senha/route'
import { POST as acceptReset } from '@/app/api/auth/aceitar-convite/route'
import { GET as me } from '@/app/api/auth/me/route'
import { proxy } from '@/proxy'
import { cleanupSalon, financialFixture, professionalActorFixture } from '../helpers/postgres-fixtures'

const salons: string[] = []
const password = 'COR04-local-inicial-2026!'
const nextPassword = 'COR04-local-alterada-2026!'
function bodyRequest(path: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(`http://localhost${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) })
}
function tokenOf(response: Response) {
  const token = response.headers.get('set-cookie')?.match(/fechou-session=([^;]+)/)?.[1]
  expect(token).toBeTruthy()
  return token!
}
async function fixture() {
  const f = await financialFixture(); salons.push(f.salon.id)
  const actor = await professionalActorFixture(f.salon.id, f.profissional.id)
  await db.usuario.update({ where: { id: actor.user.id }, data: { senha: await hashPassword(password) } })
  return { ...f, actor }
}
async function createReset(f: Awaited<ReturnType<typeof fixture>>) {
  const response = await resetLink(bodyRequest('/api/profissionais/redefinir-senha', { usuarioId: f.actor.user.id }, {
    'x-salon-id': f.salon.id, 'x-user-id': f.manager.id, 'x-user-role': 'gestor',
  }))
  expect(response.status).toBe(201)
  return new URL((await response.json()).conviteUrl, 'http://localhost').searchParams.get('token')!
}
async function authenticatedMe(token: string) {
  const incoming = new NextRequest('http://localhost/api/auth/me', { headers: { cookie: `fechou-session=${token}` } })
  const gate = await proxy(incoming)
  if (gate.headers.get('x-middleware-next') !== '1') return gate
  const forwarded = new Headers()
  for (const name of ['x-salon-id', 'x-user-id', 'x-user-role', 'x-user-email', 'x-profissional-id', 'x-session-version']) {
    const value = gate.headers.get(`x-middleware-request-${name}`)
    if (value) forwarded.set(name, value)
  }
  return me(new Request(incoming.url, { headers: forwarded }))
}

describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION !== '1')('COR-04 characterization: login e redefinição reais', () => {
  afterEach(() => vi.useRealTimers())
  afterAll(async () => { for (const id of salons) await cleanupSalon(id); await db.$disconnect() })

  it('AUT-01 sessão anterior no mesmo segundo é revogada e nova sessão permanece válida', async () => {
    const f = await fixture()
    vi.useFakeTimers({ toFake: ['Date'] })
    const second = new Date('2026-11-06T12:00:00.000Z').getTime()
    vi.setSystemTime(second + 100)
    const before = await login(bodyRequest('/api/auth/login', { email: f.actor.user.email, senha: password }))
    expect(before.status).toBe(200)
    const oldToken = tokenOf(before)
    const resetToken = await createReset(f)
    vi.setSystemTime(second + 900)
    const changed = await acceptReset(bodyRequest('/api/auth/aceitar-convite', { token: resetToken, senha: nextPassword }))
    expect(changed.status).toBe(201)
    const newToken = tokenOf(changed)
    const oldClaims = await verifyToken(oldToken), newClaims = await verifyToken(newToken)
    expect(oldClaims?.iat).toBe(second / 1000)
    expect(newClaims?.iat).toBe(second / 1000)
    const persisted = await db.usuario.findUniqueOrThrow({ where: { id: f.actor.user.id } })
    expect(persisted.sessoesValidasDesde?.getTime()).toBe(second + 900)
    expect((await authenticatedMe(oldToken)).status).toBe(401)
    expect((await authenticatedMe(newToken)).status).toBe(200)
    vi.setSystemTime(second + 17_000)
    expect((await authenticatedMe(oldToken)).status).toBe(401)
    const nextLogin = await login(bodyRequest('/api/auth/login', { email: f.actor.user.email, senha: nextPassword }))
    expect(nextLogin.status).toBe(200)
    expect((await authenticatedMe(tokenOf(nextLogin))).status).toBe(200)
  })

  it('AUT-02 sessão aquecida é revogada sem janela de cache', async () => {
    const f = await fixture()
    vi.useFakeTimers({ toFake: ['Date'] })
    const second = new Date('2026-11-06T13:00:00.000Z').getTime()
    vi.setSystemTime(second + 100)
    const before = await login(bodyRequest('/api/auth/login', { email: f.actor.user.email, senha: password }))
    expect(before.status).toBe(200)
    const oldToken = tokenOf(before)
    expect((await authenticatedMe(oldToken)).status).toBe(200)
    const resetToken = await createReset(f)
    vi.setSystemTime(second + 1_100)
    const changed = await acceptReset(bodyRequest('/api/auth/aceitar-convite', { token: resetToken, senha: nextPassword }))
    expect(changed.status).toBe(201)
    const newToken = tokenOf(changed)
    expect((await authenticatedMe(oldToken)).status).toBe(401)
    vi.setSystemTime(second + 15_101)
    expect((await authenticatedMe(oldToken)).status).toBe(401)
    expect((await authenticatedMe(newToken)).status).toBe(200)
  })
  it('EVT-05 canal aberto fecha após redefinição sem entregar novo evento e reconexão antiga falha', async () => {
    const f = await fixture()
    const oldToken = tokenOf(await login(bodyRequest('/api/auth/login', { email: f.actor.user.email, senha: password })))
    const operationId = randomUUID()
    await db.idempotentOperation.create({ data: { salonId:f.salon.id, operationScope:'evt05', operationId, actorId:'test', requestFingerprint:'test' } })
    const seed = async (index:number) => db.domainEventOutbox.create({ data: { eventId:randomUUID(), eventType:'agendamento.criado', schemaVersion:1, salonId:f.salon.id, aggregateType:'Agendamento', aggregateId:`evt05-${index}`, operationScope:'evt05', operationId, eventIndex:index, occurredAt:new Date(), payload:{profissionalId:f.profissional.id} } })
    await seed(0)
    const open = async (token:string) => {
      const req = new NextRequest('http://localhost/api/eventos', { headers: { cookie:`fechou-session=${token}` } })
      const gate = await proxy(req)
      if (gate.headers.get('x-middleware-next') !== '1') return gate
      const headers = new Headers()
      for (const name of ['x-salon-id','x-user-id','x-user-role','x-user-email','x-profissional-id','x-session-version']) {
        const value = gate.headers.get(`x-middleware-request-${name}`); if (value) headers.set(name,value)
      }
      return events(new Request(req.url,{headers}))
    }
    const response=await open(oldToken); expect(response.status).toBe(200)
    const reader=response.body!.getReader()
    expect(new TextDecoder().decode((await reader.read()).value)).toBe(': conectado\n\n')
    const first=await Promise.race([reader.read(),new Promise<never>((_,reject)=>setTimeout(()=>reject(new Error('canal não iniciou')),6000))])
    expect(new TextDecoder().decode(first.value)).toContain('evt05-0')
    const resetToken=await createReset(f)
    const changed=await acceptReset(bodyRequest('/api/auth/aceitar-convite',{token:resetToken,senha:nextPassword}))
    expect(changed.status).toBe(201)
    expect((await acceptReset(bodyRequest('/api/auth/aceitar-convite',{token:resetToken,senha:nextPassword}))).status).toBe(400)
    await seed(1)
    const after=await Promise.race([reader.read(),new Promise<never>((_,reject)=>setTimeout(()=>reject(new Error('canal não fechou')),6000))])
    expect(after.done).toBe(true)
    expect((await open(oldToken)).status).toBe(401)
    const newResponse=await open(tokenOf(changed)); expect(newResponse.status).toBe(200)
    await newResponse.body!.cancel()
  }, 15000)

  it('AUT-01 links concorrentes com a mesma versão só podem alterar uma vez', async () => {
    const f=await fixture()
    const link=await createReset(f)
    const attempts=await Promise.all([nextPassword,'Outra-Senha-2026!'].map(senha=>acceptReset(bodyRequest('/api/auth/aceitar-convite',{token:link,senha}))))
    expect(attempts.map(r=>r.status).sort()).toEqual([201,409])
    const winner=attempts.find(r=>r.status===201)!
    expect((await authenticatedMe(tokenOf(winner))).status).toBe(200)
  },15000)

  it('AUT-05 falha de leitura retorna 503 com retentativa e não apaga cookie', async () => {
    const f=await fixture()
    const token=tokenOf(await login(bodyRequest('/api/auth/login',{email:f.actor.user.email,senha:password})))
    const broken=vi.spyOn(db.usuario,'findUnique').mockRejectedValue(new Error('falha injetada'))
    try {
      const res=await proxy(new NextRequest('http://localhost/api/auth/me',{headers:{cookie:`fechou-session=${token}`}}))
      expect(res.status).toBe(503); expect(res.headers.get('retry-after')).toBe('5'); expect(res.headers.get('set-cookie')).toBeNull()
      const loginRes=await login(bodyRequest('/api/auth/login',{email:f.actor.user.email,senha:password}))
      expect(loginRes.status).toBe(503); expect(loginRes.headers.get('retry-after')).toBe('5')
    } finally { broken.mockRestore() }
    expect((await authenticatedMe(token)).status).toBe(200)
  })

  it('AUT-01 trocas sucessivas no mesmo milissegundo criam versões distintas', async () => {
    const f=await fixture()
    vi.useFakeTimers({toFake:['Date']})
    const now=new Date('2026-11-06T14:00:00.123Z').getTime(); vi.setSystemTime(now)
    const first=await acceptReset(bodyRequest('/api/auth/aceitar-convite',{token:await createReset(f),senha:nextPassword}))
    expect(first.status).toBe(201); const firstToken=tokenOf(first)
    const second=await acceptReset(bodyRequest('/api/auth/aceitar-convite',{token:await createReset(f),senha:'Terceira-Senha-2026!'}))
    expect(second.status).toBe(201)
    const user=await db.usuario.findUniqueOrThrow({where:{id:f.actor.user.id}})
    expect(user.sessoesValidasDesde?.getTime()).toBe(now+1)
    expect((await authenticatedMe(firstToken)).status).toBe(401)
    expect((await authenticatedMe(tokenOf(second))).status).toBe(200)
  })

  it('AUT-02 dois processos independentes revalidam no PostgreSQL depois da troca', async () => {
    const f=await fixture()
    const token=tokenOf(await login(bodyRequest('/api/auth/login',{email:f.actor.user.email,senha:password})))
    const script=`import { verifyToken } from './src/lib/auth.ts';
import { sessaoRevogada } from './src/shared/http/session-revocation.ts';
import { createInterface } from 'node:readline';
const session=await verifyToken(process.argv[1]);
for await (const line of createInterface({input:process.stdin})) {
  if(line==='check') console.log(await sessaoRevogada(session) ? 'revogada' : 'valida');
}`
    const bun = process.versions.bun ? process.execPath : (process.env.BUN_BIN || 'bun')
    const workers=Array.from({length:2},()=>{
      const child=spawn(bun,['-e',script,token],{cwd:process.cwd(),env:process.env,stdio:['pipe','pipe','pipe']})
      const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]()
      let stderr=''; child.stderr.on('data',chunk=>{stderr+=String(chunk)})
      const check=async()=>{
        child.stdin.write('check\n')
        const result=await Promise.race([lines.next(),new Promise<never>((_,reject)=>setTimeout(()=>reject(new Error(`subprocesso sem resposta: ${stderr}`)),8000))])
        if(result.done) throw new Error(`subprocesso encerrou: ${stderr}`)
        return result.value
      }
      return {child,check}
    })
    try {
      expect(new Set(workers.map(w=>w.child.pid)).size).toBe(2)
      expect(await Promise.all(workers.map(w=>w.check()))).toEqual(['valida','valida'])
      const changed=await acceptReset(bodyRequest('/api/auth/aceitar-convite',{token:await createReset(f),senha:nextPassword}))
      expect(changed.status).toBe(201)
      expect(await Promise.all(workers.map(w=>w.check()))).toEqual(['revogada','revogada'])
    } finally { for(const worker of workers) worker.child.kill() }
  }, 20000)

  it('AUT-04 e AUT-05 rejeita legado e sobrescreve dados internos forjados', async () => {
    const f=await fixture()
    const token=tokenOf(await login(bodyRequest('/api/auth/login',{email:f.actor.user.email,senha:password})))
    const gate=await proxy(new NextRequest('http://localhost/api/auth/me',{headers:{cookie:`fechou-session=${token}`,'x-salon-id':'forjado','x-user-id':'forjado','x-user-role':'gestor','x-profissional-id':'forjado','x-session-version':'forjado'}}))
    expect(gate.headers.get('x-middleware-request-x-salon-id')).toBe(f.salon.id)
    expect(gate.headers.get('x-middleware-request-x-user-id')).toBe(f.actor.user.id)
    expect(gate.headers.get('x-middleware-request-x-user-role')).toBe('profissional')
    expect(gate.headers.get('x-middleware-request-x-profissional-id')).toBe(f.profissional.id)
    expect(gate.headers.get('x-middleware-request-x-session-version')).toBe('0')
    const legacy=await new SignJWT({userId:f.actor.user.id,salonId:f.salon.id,email:f.actor.user.email,role:'profissional',profissionalId:f.profissional.id}).setProtectedHeader({alg:'HS256'}).setExpirationTime('7d').sign(new TextEncoder().encode(process.env.JWT_SECRET || 'fechou-development-only-secret'))
    expect((await authenticatedMe(legacy)).status).toBe(401)
    const loginPage=await proxy(new NextRequest('http://localhost/login',{headers:{cookie:`fechou-session=${legacy}`}}))
    expect(loginPage.headers.get('x-middleware-next')).toBe('1')
  })

  it('AUT-01 login concorrente com senha anterior não recebe versão nova', async () => {
    const f=await fixture(), reset=await createReset(f)
    let release!:()=>void, validated!:()=>void
    const wait=new Promise<void>(resolve=>{release=resolve}), seen=new Promise<void>(resolve=>{validated=resolve})
    const original=identityCrypto.verify
    const spy=vi.spyOn(identityCrypto,'verify').mockImplementation(async (password,hash)=>{
      const result=await original(password,hash); validated(); await wait; return result
    })
    try {
      const pending=login(bodyRequest('/api/auth/login',{email:f.actor.user.email,senha:password}))
      await seen
      const changed=await acceptReset(bodyRequest('/api/auth/aceitar-convite',{token:reset,senha:nextPassword}))
      expect(changed.status).toBe(201)
      release()
      const oldLogin=await pending
      expect(oldLogin.status).toBe(200)
      expect((await authenticatedMe(tokenOf(oldLogin))).status).toBe(401)
      expect((await authenticatedMe(tokenOf(changed))).status).toBe(200)
    } finally { release(); spy.mockRestore() }
  },15000)

  it('AUT-01 escrita de redefinição falha se o alvo mudar papel ou email durante o cálculo do hash', async () => {
    const f=await fixture(), reset=await createReset(f)
    let release!:()=>void, hashing!:()=>void
    const wait=new Promise<void>(resolve=>{release=resolve}), seen=new Promise<void>(resolve=>{hashing=resolve})
    const original=identityCrypto.hash
    const spy=vi.spyOn(identityCrypto,'hash').mockImplementation(async (pwd)=>{
      const result=await original(pwd); hashing(); await wait; return result
    })
    try {
      const pending=acceptReset(bodyRequest('/api/auth/aceitar-convite',{token:reset,senha:nextPassword}))
      await seen
      await db.usuario.update({where:{id:f.actor.user.id},data:{papel:'gestor',profissionalId:null}})
      release()
      const res=await pending
      expect(res.status).toBe(409)
      const persisted=await db.usuario.findUniqueOrThrow({where:{id:f.actor.user.id}})
      expect(persisted.sessoesValidasDesde).toBeNull()
    } finally { release(); spy.mockRestore() }
  },15000)

})
