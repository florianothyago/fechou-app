import { testSlot } from '../../scripts/e2e-slot.mjs'
import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { db } from '@/lib/db'
import { cleanupSalon } from '../helpers/postgres-fixtures'

const target=new URL(process.env.DATABASE_URL ?? 'http://invalid')
if(process.env.FECHOU_E2E_GUARD!=='verified'||target.hostname!=='127.0.0.1'||target.port!==String(testSlot().port)||target.pathname!=='/fechou_e2e') throw new Error('Use verified exclusive E2E runner')
const salons:string[]=[]
test.afterAll(async()=>{try{for(const id of salons) await cleanupSalon(id)}finally{await db.$disconnect()}})

test('COR-01 PR-05: onboarding real habilita serviço e permite primeira reserva pública',async({page})=>{
 test.setTimeout(120_000)
 const tag=randomUUID(),slug=`cor01-${tag}`
 await page.goto('/login');await page.getByRole('tab',{name:'Criar Conta'}).click()
 const form=page.getByRole('tabpanel',{name:'Criar Conta'})
 await form.getByLabel('Seu Nome').fill('Gestora Teste');await form.getByLabel('Email').fill(`cor01-${tag}@example.test`);await form.getByLabel('Senha').fill('senha-teste-123')
 await form.getByLabel('Nome do Salao').fill('Salão COR01');await form.getByLabel('Link do Salao').fill(slug)
 const register=page.waitForResponse(r=>r.url().endsWith('/api/auth/register')&&r.request().method()==='POST')
 await form.getByRole('button',{name:'Criar minha conta'}).click();expect((await register).status()).toBe(200)
 const salon=await db.salon.findUniqueOrThrow({where:{slug}});salons.push(salon.id)
 await page.goto('/onboarding');await page.getByLabel('WhatsApp do salão').fill('11988880000');await page.getByRole('button',{name:'Continuar',exact:true}).click()
 await expect(page.getByRole('heading',{name:'Quando o salão abre?'})).toBeVisible();await page.getByRole('button',{name:'Continuar',exact:true}).click()
 await expect(page.getByRole('heading',{name:'O que o salão faz?'})).toBeVisible();await page.getByLabel('Preço de Corte feminino',{exact:true}).fill('200');await page.getByRole('button',{name:'Continuar',exact:true}).click()
 await expect(page.getByRole('heading',{name:'Quem trabalha com você?'})).toBeVisible()
 await page.getByRole('textbox',{name:'Nome',exact:true}).fill('Ana Nova');await page.getByRole('textbox',{name:'WhatsApp',exact:true}).fill('11977770000')
 await page.getByRole('checkbox',{name:'Corte feminino para Ana Nova'}).check()
 await page.getByRole('button',{name:'Continuar',exact:true}).click()
 await expect(page.getByRole('heading',{name:'Pronto! Seu salão já recebe reservas'})).toBeVisible()
 const service=await db.servico.findFirstOrThrow({where:{salonId:salon.id,nome:'Corte feminino'}}), pro=await db.profissional.findFirstOrThrow({where:{salonId:salon.id,nome:'Ana Nova'}})
 const links=await db.$queryRaw<Array<{profissional_id:string;servico_id:string}>>`SELECT profissional_id,servico_id FROM profissional_servicos WHERE salon_id=${salon.id}`
 expect(links).toEqual([{profissional_id:pro.id,servico_id:service.id}])
 await page.reload();await expect(page.getByRole('heading',{name:'Pronto! Seu salão já recebe reservas'})).toBeVisible()
 expect(await db.profissional.count({where:{salonId:salon.id}})).toBe(1)
 expect(await db.profissionalServico.count({where:{salonId:salon.id}})).toBe(1)
 const showcase=await page.request.get(`/api/vitrine/${slug}`);expect(showcase.status()).toBe(200)
 expect((await showcase.json()).servicos.find((s:{id:string})=>s.id===service.id).profissionais.map((p:{id:string})=>p.id)).toContain(pro.id)
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
 let selected:{inicio:string;profissionalId:string}|undefined
 for(let n=2;n<10&&!selected;n++){
  const date=new Date(new Date(`${today}T00:00:00Z`).getTime()+n*86400000).toISOString().slice(0,10)
  const response=await page.request.get(`/api/agenda/disponibilidade?slug=${slug}&servicoId=${service.id}&data=${date}`);expect(response.status()).toBe(200)
  selected=(await response.json()).horarios.find((h:{profissionalId:string})=>h.profissionalId===pro.id)
 }
 expect(selected).toBeTruthy()
 expect((await page.request.get(`/api/agendar/${slug}`)).status()).toBe(200)
 const reservation=await page.request.post(`/api/agendar/${slug}`,{headers:{'Idempotency-Key':randomUUID()},data:{servicoId:service.id,profissionalId:pro.id,dataHora:selected!.inicio,clienteNome:'Cliente COR01',clienteTelefone:'11955550001'}})
 expect(reservation.status()).toBe(201)
 const body=await reservation.json()
 const rows=await db.$queryRaw<Array<{profissional_id:string;servico_id:string}>>`SELECT profissional_id,servico_id FROM agendamentos WHERE id=${body.reserva.id} AND salon_id=${salon.id}`
 expect(rows).toEqual([{profissional_id:pro.id,servico_id:service.id}])
})
