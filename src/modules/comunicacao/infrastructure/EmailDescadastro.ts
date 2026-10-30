import { SignJWT,jwtVerify } from 'jose'
import { db } from '@/lib/db'
import { UnauthorizedError } from '@/shared/errors/domain-errors'
function secret(){const s=process.env.JWT_SECRET;if(!s||s.length<32)throw new Error('JWT_SECRET inválido');return new TextEncoder().encode(s)}
export async function tokenDescadastro(salonId:string,clienteId:string){return new SignJWT({salonId,clienteId,purpose:'email-unsubscribe'}).setProtectedHeader({alg:'HS256'}).setIssuer('fechou-email').setAudience('email-unsubscribe').setIssuedAt().sign(secret())}
export async function descadastrarEmail(token:string){
 let salonId:string,clienteId:string
 try{const {payload}=await jwtVerify(token,secret(),{algorithms:['HS256'],issuer:'fechou-email',audience:'email-unsubscribe'});if(payload.purpose!=='email-unsubscribe'||typeof payload.salonId!=='string'||typeof payload.clienteId!=='string')throw new Error();salonId=payload.salonId;clienteId=payload.clienteId}catch{throw new UnauthorizedError('Link de descadastro inválido')}
 await db.cliente.updateMany({where:{id:clienteId,salonId},data:{optOutEmail:true}})
 return {ok:true}
}
