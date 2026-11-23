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
it('prévia retorna dados da profissional e a pessoa que emitiu o convite',async()=>{
 const {IdentidadeUseCases}=await import('@/modules/identidade/application/use-cases/IdentidadeUseCases')
 const repo={inviteIssuerCutoff:async()=>null,inviteTarget:async()=>({nome:'Ana',salon:{nome:'Studio'}}),inviteDetails:async()=>({whatsapp:'11999999999',convidadoPor:{nome:'Bia'}})} as unknown as import('@/modules/identidade/application/ports/IIdentidadeRepository').IIdentidadeRepository
 const crypto={verifyInvite:async()=>({salonId:'s',profissionalId:'p',email:'a@example.com'})} as unknown as import('@/modules/identidade/application/ports/IIdentidadeRepository').IIdentityCrypto
 expect(await new IdentidadeUseCases(repo,crypto).previewInvite('token')).toMatchObject({profissionalNome:'Ana',whatsapp:'11999999999',convidadoPor:{nome:'Bia'}})
})
it('autor do convite viaja no token assinado e não muda com outro convite',async()=>{
 vi.stubEnv('JWT_SECRET','segredo-de-teste-com-mais-de-32-caracteres')
 const {signInviteToken,verifyInviteToken}=await import('@/lib/auth')
 const token=await signInviteToken({salonId:'s',profissionalId:'p',email:'a@example.com',convidadoPorId:'u1'})
 expect(await verifyInviteToken(token)).toMatchObject({convidadoPorId:'u1'})
 vi.unstubAllEnvs()
})
