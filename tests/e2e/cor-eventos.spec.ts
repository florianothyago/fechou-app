import { testSlot } from '../../scripts/e2e-slot.mjs'
import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { expect, test } from '@playwright/test'
import { db } from '@/lib/db'
import { cleanupSalon } from '../helpers/postgres-fixtures'

const target = new URL(process.env.DATABASE_URL ?? 'http://invalid')
if (process.env.FECHOU_E2E_GUARD !== 'verified' || target.port !== String(testSlot().port) || target.hostname !== '127.0.0.1' || target.pathname !== '/fechou_e2e') throw new Error('Use the verified exclusive E2E runner')
const salons: string[] = []
const password = 'COR05-browser-only-2026!'
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date())

test.afterAll(async () => { try { for (const id of salons) await cleanupSalon(id) } finally { await db.$disconnect() } })

test('EVT-01/03/06: página converge após queda, replay fora da janela e rajada acima de 500 IDs', async ({ page, browser }) => {
  test.setTimeout(90_000)
  const tag = randomUUID(), salon = await db.salon.create({ data: { nome:'Eventos navegador', slug:`e2e-cor05-${tag}`, timeZone:'America/Sao_Paulo' } }); salons.push(salon.id)
  const professional = await db.profissional.create({ data: { salonId:salon.id, nome:'Executora Conexão' } })
  const service = await db.servico.create({ data: { salonId:salon.id, nome:'Serviço Conexão', precoBase:173.21, duracaoMinutos:30 } })
  const rule = await db.reguaComissao.create({ data: { salonId:salon.id, servicoId:service.id, nome:'Padrão', percentualA:30, percentualB:20, percentualC:50 } })
  await db.reguaServico.create({ data: { salonId:salon.id, reguaId:rule.id, servicoId:service.id } })
  await db.profissionalServico.create({ data: { salonId:salon.id, profissionalId:professional.id, servicoId:service.id } })
  await db.horarioFuncionamento.createMany({ data:Array.from({length:7}, (_,diaSemana)=>({salonId:salon.id,diaSemana,abreMin:480,fechaMin:1320})) })
  const user = await db.usuario.create({ data: { salonId:salon.id, nome:'Gestora Conexão', email:`cor05-${tag}@example.test`, senha:await bcrypt.hash(password,10), papel:'gestor' } })
  const clients = await Promise.all(['Cliente Evento Confirmado','Cliente Conexão Recuperada'].map((nome,i)=>db.cliente.create({ data: { salonId:salon.id, nome, telefone:`1191234555${i}` } })))
  const mutation = await browser.newContext({ baseURL:process.env.APP_URL })
  try {
    await page.addInitScript(() => {
      const nativeEventSource = window.EventSource
      const observed = window as typeof window & { cor05Ids: string[] }
      observed.cor05Ids = []
      window.EventSource = class extends nativeEventSource {
        constructor(url: string | URL, options?: EventSourceInit) {
          super(url, options)
          this.addEventListener('message', (event: MessageEvent) => observed.cor05Ids.push(event.lastEventId))
        }
      }
    })
    expect((await page.request.post('/api/auth/login',{data:{email:user.email,senha:password}})).status()).toBe(200)
    expect((await mutation.request.post('/api/auth/login',{data:{email:user.email,senha:password}})).status()).toBe(200)
    const initialOperation = randomUUID(), initialTime = new Date()
    await db.idempotentOperation.create({data:{salonId:salon.id,operationScope:'cor05-initial',operationId:initialOperation,actorId:user.id,requestFingerprint:'fixture'}})
    await db.domainEventOutbox.create({data:{eventId:`initial-${randomUUID()}`,eventType:'agendamento.confirmado',schemaVersion:1,salonId:salon.id,aggregateType:'Agendamento',aggregateId:'initial',operationScope:'cor05-initial',operationId:initialOperation,eventIndex:0,occurredAt:initialTime,payload:{salonId:salon.id,agendamentoId:'initial',profissionalId:professional.id}}})
    await page.setViewportSize({width:1440,height:1000})
    const channel = page.waitForResponse(r=>r.url().endsWith('/api/eventos') && r.status()===200)
    await page.goto('/agenda'); await channel
    await expect(page.getByText(clients[0].nome,{exact:true})).toHaveCount(0)
    const create = async (i:number) => {
      const response = await mutation.request.post('/api/agenda',{headers:{'Idempotency-Key':randomUUID()},data:{clienteId:clients[i].id,profissionalId:professional.id,servicoId:service.id,dataHora:`${today}T${i===0?'14:00':'16:00'}`}})
      expect(response.status()).toBe(201)
      return response.json()
    }
    const first = await create(0)
    await expect(page.getByText(clients[0].nome,{exact:true}).first()).toBeVisible()
    await page.context().setOffline(true)
    const second = await create(1)
    // Move this fixture event outside the replay window. Recovery must consult authoritative data.
    await db.domainEventOutbox.updateMany({where:{salonId:salon.id,aggregateId:second.id},data:{createdAt:new Date(Date.now()-30_000)}})
    // A burst uses a separate fixture operation: these events only signal invalidation.
    const operationId = randomUUID(), burstPrefix = `burst-${randomUUID()}`
    await db.idempotentOperation.create({ data: { salonId:salon.id, operationScope:'cor05-burst', operationId, actorId:user.id, requestFingerprint:'fixture' } })
    const createdAt = new Date()
    await db.domainEventOutbox.createMany({ data:Array.from({length:502}, (_,eventIndex)=>({
      eventId:`${burstPrefix}-${String(eventIndex).padStart(4,'0')}`, eventType:'agendamento.criado', schemaVersion:1,
      salonId:salon.id, aggregateType:'Agendamento', aggregateId:first.id, operationScope:'cor05-burst', operationId,
      eventIndex, occurredAt:createdAt, createdAt, payload:{ salonId:salon.id, agendamentoId:first.id, clienteId:clients[0].id, servicoId:service.id, dataHoraIso:`${today}T17:00:00.000Z`, valorEstimado:17321, profissionalId:professional.id },
    })) })
    await expect(page.getByText(clients[1].nome,{exact:true})).toHaveCount(0)
    const refreshed = page.waitForResponse(r=>/\/api\/agenda\//.test(r.url()) && r.ok())
    await page.context().setOffline(false); await refreshed
    await expect(page.getByText(clients[1].nome,{exact:true}).first()).toBeVisible()
    await expect.poll(async () => page.evaluate((prefix) => new Set((window as typeof window & {cor05Ids:string[]}).cor05Ids.filter(id=>id.startsWith(prefix))).size, burstPrefix), { timeout:30_000 }).toBe(502)
    await expect.poll(async () => page.evaluate((prefix) => {
      const ids = (window as typeof window & {cor05Ids:string[]}).cor05Ids.filter(id=>id.startsWith(prefix))
      return ids.length - new Set(ids).size
    }, burstPrefix), { timeout:30_000 }).toBeGreaterThan(0)
    const rows = await db.$queryRaw<Array<{id:string;nome:string}>>`SELECT a.id, c.nome FROM agendamentos a JOIN clientes c ON c.id=a.cliente_id WHERE a.salon_id=${salon.id} ORDER BY a.data_hora`
    expect(rows).toEqual([{id:first.id,nome:clients[0].nome},{id:second.id,nome:clients[1].nome}])
    expect(await db.pagamento.count({where:{agendamento:{salonId:salon.id}}})).toBe(0)
    expect(await db.domainEventOutbox.count({where:{salonId:salon.id, operationScope:'cor05-burst'}})).toBe(502)
    expect(await db.idempotentOperation.count({where:{salonId:salon.id, operationScope:'cor05-burst'}})).toBe(1)
    await page.reload()
    await expect(page.getByText(clients[0].nome,{exact:true}).first()).toBeVisible()
    await expect(page.getByText(clients[1].nome,{exact:true}).first()).toBeVisible()

    // Troca real de conta no mesmo contexto e na mesma aba, com dados distintos.
    const otherSalon = await db.salon.create({data:{nome:'Outro salão eventos',slug:`e2e-other-${tag}`,timeZone:'America/Sao_Paulo'}}); salons.push(otherSalon.id)
    const otherPro = await db.profissional.create({data:{salonId:otherSalon.id,nome:'Profissional Outro Salão'}})
    const otherService = await db.servico.create({data:{salonId:otherSalon.id,nome:'Serviço Outro Salão',precoBase:100,duracaoMinutos:30}})
    await db.profissionalServico.create({data:{salonId:otherSalon.id,profissionalId:otherPro.id,servicoId:otherService.id}})
    await db.horarioFuncionamento.createMany({data:Array.from({length:7},(_,diaSemana)=>({salonId:otherSalon.id,diaSemana,abreMin:480,fechaMin:1320}))})
    const otherUser = await db.usuario.create({data:{salonId:otherSalon.id,nome:'Outra Gestora',email:`other-${tag}@example.test`,senha:await bcrypt.hash(password,10),papel:'gestor'}})
    const otherClient = await db.cliente.create({data:{salonId:otherSalon.id,nome:'Cliente Outro Salão',telefone:'11977776666'}})
    const otherAppointment = await db.agendamento.create({data:{salonId:otherSalon.id,profissionalId:otherPro.id,servicoId:otherService.id,clienteId:otherClient.id,dataHora:new Date(`${today}T18:00:00.000Z`),status:'agendado'}})
    await page.getByRole('button',{name:/^Conta de /}).first().click()
    await page.getByRole('button',{name:'Sair da conta'}).click()
    await expect(page).toHaveURL(/\/login$/)
    const form = page.getByRole('tabpanel',{name:'Entrar'})
    await form.getByLabel('Email').fill(otherUser.email)
    await form.getByLabel('Senha').fill(password)
    const loginResponse = page.waitForResponse(r=>r.url().endsWith('/api/auth/login') && r.request().method()==='POST')
    await form.getByRole('button',{name:'Entrar'}).click()
    expect((await loginResponse).status()).toBe(200)
    await expect(page).not.toHaveURL(/\/login$/)
    const nextChannel = page.waitForRequest(r=>r.url().endsWith('/api/eventos'))
    await page.goto('/agenda'); await nextChannel
    await expect(page.getByText(otherClient.nome,{exact:true}).first()).toBeVisible()
    for (const client of clients) await expect(page.getByText(client.nome,{exact:true})).toHaveCount(0)
    const oldEvent = `old-after-switch-${randomUUID()}`, newEvent = `new-after-switch-${randomUUID()}`
    for (const [eventSalon, actor, eventId, appointmentId, proId] of [
      [salon.id,user.id,oldEvent,first.id,professional.id],
      [otherSalon.id,otherUser.id,newEvent,otherAppointment.id,otherPro.id],
    ]) {
      const op = randomUUID()
      await db.idempotentOperation.create({data:{salonId:eventSalon,operationScope:'cor05-switch',operationId:op,actorId:actor,requestFingerprint:'fixture'}})
      await db.domainEventOutbox.create({data:{eventId,eventType:'agendamento.confirmado',schemaVersion:1,salonId:eventSalon,aggregateType:'Agendamento',aggregateId:appointmentId,operationScope:'cor05-switch',operationId:op,eventIndex:0,occurredAt:new Date(),payload:{salonId:eventSalon,agendamentoId:appointmentId,profissionalId:proId}}})
    }
    await expect.poll(async()=>page.evaluate((id)=>(window as typeof window & {cor05Ids:string[]}).cor05Ids.includes(id),newEvent),{timeout:15000}).toBe(true)
    const seenAfterSwitch = await page.evaluate(()=>(window as typeof window & {cor05Ids:string[]}).cor05Ids)
    expect(seenAfterSwitch).not.toContain(oldEvent)
    await expect(page.getByText(otherClient.nome,{exact:true}).first()).toBeVisible()
    for (const client of clients) await expect(page.getByText(client.nome,{exact:true})).toHaveCount(0)
  } finally { await page.context().setOffline(false); await mutation.close() }
})
