import {randomUUID} from 'node:crypto'
import {afterAll,describe,expect,it} from 'vitest'
import {db} from '@/lib/db'
import {identidade} from '@/modules/identidade'
import {catalogo} from '@/modules/catalogo'
import {verifyToken,verifyPassword,hashPassword,signToken,signInviteToken} from '@/lib/auth'
import {POST as login} from '@/app/api/auth/login/route'
import {POST as accept} from '@/app/api/auth/aceitar-convite/route'
import {POST as upsell} from '@/app/api/servicos/upsell/route'
import {POST as register} from '@/app/api/auth/register/route'
import {financialFixture,cleanupSalon} from '../helpers/postgres-fixtures'
const salons:string[]=[]
async function fixture(){const f=await financialFixture();salons.push(f.salon.id);return f}
const request=(path:string,body:any,ctx?:{salonId:string;userId:string})=>new Request('http://localhost/api/'+path,{method:'POST',headers:{'content-type':'application/json',...(ctx?{'x-salon-id':ctx.salonId,'x-user-id':ctx.userId,'x-user-role':'gestor'}:{})},body:JSON.stringify(body)})
describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION!=='1')('WP-004 identity and catalog PostgreSQL acceptance',()=>{
 afterAll(async()=>{for(const id of salons)await cleanupSalon(id);await db.$disconnect()})
 it('registration atomically stores bcrypt password and issues own JWT session cookie',async()=>{
  const id=randomUUID(),body={nome:'Manager',email:`m-${id}@example.test`,senha:'secret-test-password',nomeSalao:'New salon',slug:`new-${id}`}
  const response=await register(request('auth/register',body));expect(response.status).toBe(200)
  const user=await db.usuario.findUniqueOrThrow({where:{email:body.email}});salons.push(user.salonId)
  expect(user.senha).not.toBe(body.senha);expect(await verifyPassword(body.senha,user.senha)).toBe(true)
  const token=response.headers.get('set-cookie')!.split(';')[0].split('=')[1]
  expect(await verifyToken(token)).toMatchObject({userId:user.id,salonId:user.salonId,role:'gestor'})
 })
 it('AC-WP4-02: professional inactivated before login receives 403 and no session',async()=>{
  const f=await fixture(),email=`pro-${randomUUID()}@example.test`
  await db.usuario.create({data:{email,nome:'Pro',senha:await hashPassword('password-test'),salonId:f.salon.id,profissionalId:f.profissional.id}})
  const active=await login(request('auth/login',{email,senha:'password-test'}));expect(active.status).toBe(200)
  await db.profissional.update({where:{id:f.profissional.id},data:{ativo:false}})
  const inactive=await login(request('auth/login',{email,senha:'password-test'}));expect(inactive.status).toBe(403);expect(inactive.headers.get('set-cookie')).toBeNull()
 })
 it('AC-WP4-01/EC-WP4-01..03: invites cannot authenticate session, session cannot accept invite, inactive target denied',async()=>{
  const f=await fixture(),email=`invited-${randomUUID()}@example.test`
  const invitation=await identidade.invite(f.ctx,{profissionalId:f.profissional.id,email})
  expect(await verifyToken(invitation.token)).toBeNull()
  const normal=await signToken({userId:f.ctx.userId,salonId:f.salon.id,email:'manager@example.test',role:'gestor'})
  expect((await accept(request('auth/aceitar-convite',{token:normal,senha:'password-test'}))).status).toBe(400)
  await db.profissional.update({where:{id:f.profissional.id},data:{ativo:false}})
  expect((await accept(request('auth/aceitar-convite',{token:invitation.token,senha:'password-test'}))).status).toBe(403)
  expect(await db.usuario.count({where:{profissionalId:f.profissional.id}})).toBe(0)
 })
 it('same invite accepted concurrently creates exactly one hashed user; foreign-tenant invite cannot bind profile',async()=>{
  const f=await fixture(),other=await fixture(),email=`race-${randomUUID()}@example.test`,invitation=await identidade.invite(f.ctx,{profissionalId:f.profissional.id,email})
  const outcomes=await Promise.all([accept(request('auth/aceitar-convite',{token:invitation.token,senha:'password-test'})),accept(request('auth/aceitar-convite',{token:invitation.token,senha:'password-test'}))])
  expect(outcomes.map(r=>r.status).sort()).toEqual([201,409])
  expect(await db.usuario.count({where:{salonId:f.salon.id,profissionalId:f.profissional.id}})).toBe(1)
  const forged=await signInviteToken({salonId:f.salon.id,profissionalId:other.profissional.id,email:`other-${randomUUID()}@example.test`})
  expect((await accept(request('auth/aceitar-convite',{token:forged,senha:'password-test'}))).status).toBe(403)
 })
 it('AC-WP4-03/EC-WP4-04: cross-tenant or inactive upsell rejected without link or orphan extra',async()=>{
  const f=await fixture(),other=await fixture()
  const foreign=await db.adicional.create({data:{salonId:other.salon.id,nome:'Other',preco:20}})
  const response=await upsell(request('servicos/upsell',{servicoId:f.servico.id,adicionalId:foreign.id},f.ctx));expect(response.status).toBe(404)
  expect(await db.servicoAdicional.count({where:{servicoId:f.servico.id}})).toBe(0)
  const own=await db.adicional.create({data:{salonId:f.salon.id,nome:'Inactive',preco:20,ativo:false}})
  expect((await upsell(request('servicos/upsell',{servicoId:f.servico.id,adicionalId:own.id},f.ctx))).status).toBe(404)
  await db.adicional.update({where:{id:own.id},data:{ativo:true}})
  expect((await upsell(request('servicos/upsell',{servicoId:f.servico.id,adicionalId:own.id},f.ctx))).status).toBe(201)
 })
 it('EC-WP4-05: rule sum validation rejects 90%, accepts 33.33+33.33+33.34 and persists correct basis points',async()=>{
  const f=await fixture(),base={tipo:'servico',tipoId:f.servico.id,nome:'Fractional',percentualA:33.33,percentualB:33.33,percentualC:33.34}
  await expect(async()=>catalogo.execute('reguas','POST',f.ctx,{...base,percentualA:30,percentualB:20,percentualC:40},new URLSearchParams(),{})).rejects.toThrow()
  const value=await catalogo.execute('reguas','POST',f.ctx,base,new URLSearchParams(),{})
  expect(value.percentualC).toBe(33.34)
  const [row]=await db.$queryRaw<Array<{percentual_a:number;percentual_b:number;percentual_c:number}>>`SELECT percentual_a,percentual_b,percentual_c FROM reguas_comissao WHERE id=${value.id}`
  expect(row).toEqual({percentual_a:3333,percentual_b:3333,percentual_c:3334})
 })
 it('catalog mutations validate current tenant and soft-delete preserves references and hides inactive profiles',async()=>{
  const f=await fixture(),other=await fixture()
  await expect(catalogo.execute('servicos','PUT',other.ctx,{id:f.servico.id,nome:'Stolen'},new URLSearchParams(),{})).rejects.toThrow()
  await expect(catalogo.execute('profissionais','DELETE',f.ctx,{},new URLSearchParams({id:f.profissional.id}),{})).rejects.toThrow()
  const unused=await db.profissional.create({data:{salonId:f.salon.id,nome:'Unused'}})
  await catalogo.execute('profissionais','DELETE',f.ctx,{},new URLSearchParams({id:unused.id}),{})
  expect((await db.profissional.findUniqueOrThrow({where:{id:unused.id}})).ativo).toBe(false)
  expect((await catalogo.execute('profissionais','GET',f.ctx,{},new URLSearchParams(),{})).some((p:any)=>p.id===unused.id)).toBe(false)
 })
 it('hours require integer minutes and closing after opening, including partial config updates',async()=>{
  const f=await fixture()
  await expect(identidade.config(f.ctx,{horaAbertura:1200,horaFechamento:480})).rejects.toThrow()
  await expect(identidade.config(f.ctx,{horaAbertura:480.5})).rejects.toThrow()
  const result=await identidade.config(f.ctx,{horaAbertura:540})
  expect(result.horaAbertura).toBe(540)
 })
})
