import { testSlot } from '../../scripts/e2e-slot.mjs'
import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { db } from '@/lib/db'
import { cleanupSalon } from '../helpers/postgres-fixtures'

const target = new URL(process.env.DATABASE_URL ?? 'http://invalid')
if (process.env.FECHOU_E2E_GUARD !== 'verified' || target.port !== String(testSlot().port) || target.hostname !== '127.0.0.1' || target.pathname !== '/fechou_e2e') throw new Error('Use verified exclusive E2E runner')
const salons: string[] = []
const today = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
const plus = (n:number) => new Date(new Date(`${today}T00:00Z`).getTime()+n*86400000).toISOString().slice(0,10)

test.afterAll(async()=>{try{for(const id of salons)await cleanupSalon(id)}finally{await db.$disconnect()}})

test('TMP-04/05: nova aba pelo link remarca, recarrega e cancela com persistência conferida', async ({ browser }) => {
  test.setTimeout(100_000)
  const salon = await db.salon.create({data:{nome:'Calendário do link',slug:`e2e-link-${randomUUID()}`,timeZone:'America/Sao_Paulo'}});salons.push(salon.id)
  const pro = await db.profissional.create({data:{salonId:salon.id,nome:'Executora Calendário'}})
  const service = await db.servico.create({data:{salonId:salon.id,nome:'Serviço Calendário',precoBase:123.45,duracaoMinutos:60}})
  const rule = await db.reguaComissao.create({data:{salonId:salon.id,servicoId:service.id,nome:'Regra do serviço',percentualA:30,percentualB:20,percentualC:50}})
  await db.reguaServico.create({data:{salonId:salon.id,servicoId:service.id,reguaId:rule.id}})
  await db.profissionalServico.create({data:{salonId:salon.id,profissionalId:pro.id,servicoId:service.id}})
  await db.horarioFuncionamento.createMany({data:Array.from({length:7},(_,diaSemana)=>({salonId:salon.id,diaSemana,abreMin:480,fechaMin:1200}))})
  const initial = await browser.newContext({baseURL:process.env.APP_URL})
  const management = await browser.newContext({baseURL:process.env.APP_URL,viewport:{width:390,height:844}})
  try {
    expect((await initial.request.get(`/api/agendar/${salon.slug}`)).status()).toBe(200)
    const booked = await initial.request.post(`/api/agendar/${salon.slug}`,{headers:{'Idempotency-Key':randomUUID()},data:{servicoId:service.id,profissionalId:pro.id,dataHora:`${plus(3)}T14:00`,clienteNome:'Cliente Link Persistido',clienteTelefone:'11955550001'}})
    expect(booked.status()).toBe(201)
    const created = await booked.json(), id = created.reserva.id
    const before = await db.agendamento.findUniqueOrThrow({where:{id}})
    expect(before.dataHora.toISOString()).toBe(`${plus(3)}T14:00:00.000Z`)
    expect((await management.request.post(`/api/agenda/${id}/resumo-publico`)).status()).toBe(401)
    const page = await management.newPage()
    await page.goto(created.reserva.linkMinhaReserva)
    await expect(page.getByRole('button',{name:'Remarcar',exact:true})).toBeVisible()
    await expect(page.getByRole('region',{name:'Reserva',exact:true})).toContainText('14:00')
    await page.getByRole('button',{name:'Cancelar',exact:true}).click()
    await expect(page.getByRole('heading',{name:'Cancelar reserva',exact:true})).toBeVisible()
    await page.getByRole('button',{name:'Voltar',exact:true}).click()
    expect((await db.agendamento.findUniqueOrThrow({where:{id}})).status).toBe('agendado')
    await page.getByRole('button',{name:'Remarcar',exact:true}).click()
    await page.getByRole('button',{name:/Ver o mês inteiro/}).click()
    const selectedDay = plus(4), d = new Date(`${selectedDay}T00:00Z`)
    const name = new RegExp(`\\b${d.getUTCDate()} de ${new Intl.DateTimeFormat('pt-BR',{month:'long',timeZone:'UTC'}).format(d)}`,'i')
    if (selectedDay.slice(0,7)!==plus(1).slice(0,7)) await page.getByRole('button',{name:'Próximo mês',exact:true}).click()
    await page.getByRole('button',{name}).click()
    await page.getByRole('button',{name:'10:00',exact:true}).click()
    const change = page.waitForResponse(r=>r.url().endsWith('/api/agenda/reagendar-publico')&&r.request().method()==='PUT')
    await page.getByRole('button',{name:/^Remarcar para/}).click()
    expect((await change).status()).toBe(200)
    await expect(page.getByRole('region',{name:'Reserva',exact:true})).toContainText('10:00')
    await page.reload()
    await expect(page.getByRole('region',{name:'Reserva',exact:true})).toContainText('10:00')
    const [row] = await db.$queryRaw<Array<{data_hora:Date;status:string;profissional_id:string;cliente_id:string}>>`SELECT data_hora,status,profissional_id,cliente_id FROM agendamentos WHERE id=${id} AND salon_id=${salon.id}`
    expect(row).toEqual({data_hora:new Date(`${selectedDay}T10:00Z`),status:'agendado',profissional_id:pro.id,cliente_id:before.clienteId})
    const cancel = page.waitForResponse(r=>r.url().endsWith(`/api/agenda/${id}/cancelar-link`)&&r.request().method()==='POST')
    await page.getByRole('button',{name:'Cancelar',exact:true}).click()
    await page.getByRole('button',{name:'Cancelar mesmo assim',exact:true}).click()
    expect((await cancel).status()).toBe(200)
    await expect(page.getByRole('status').filter({hasText:'Reserva cancelada'}).first()).toBeVisible()
    await page.reload()
    await expect(page.getByRole('status').filter({hasText:'Reserva cancelada'}).first()).toBeVisible()
    expect((await db.agendamento.findUniqueOrThrow({where:{id}})).status).toBe('cancelado')
    expect(await db.agendamento.count({where:{salonId:salon.id}})).toBe(1)
    expect(await db.cliente.count({where:{salonId:salon.id}})).toBe(1)
    expect(await db.pagamento.count({where:{agendamento:{salonId:salon.id}}})).toBe(0)
  } finally {await initial.close();await management.close()}
})
