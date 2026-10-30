import { expect, it, vi } from 'vitest'
import { SignJWT } from 'jose'
import { expiredInviteToken } from '@/lib/auth'
it('só recupera o salão de convite vencido com assinatura e finalidade válidas',async()=>{
 vi.stubEnv('JWT_SECRET','segredo-de-teste-com-mais-de-32-caracteres')
 const sign=(purpose:string)=>new SignJWT({userId:'convite',purpose,role:'recepcionista',salonId:'s',email:'a@example.com'}).setProtectedHeader({alg:'HS256'}).setExpirationTime(Math.floor(Date.now()/1000)-60).sign(new TextEncoder().encode(process.env.JWT_SECRET))
 const token=await sign('invite')
 expect(await expiredInviteToken(token)).toMatchObject({salonId:'s'})
 expect(await expiredInviteToken(token+'adulterado')).toBeNull()
 expect(await expiredInviteToken(await sign('session'))).toBeNull()
 vi.unstubAllEnvs()
})
