import { randomUUID, randomBytes, createHash } from 'node:crypto'
import { SignJWT, jwtVerify } from 'jose'
import { ForbiddenError, UnauthorizedError } from '../errors/domain-errors'
const cookieName='fechou-public-actor'
export const novoCodigoCurto=()=>randomBytes(18).toString('base64url')
export const hashCodigoCurto=(codigo:string)=>createHash('sha256').update(codigo).digest('hex')
function secret(){const s=process.env.JWT_SECRET;if(!s||s.length<32)throw new Error('JWT_SECRET deve conter ao menos 32 caracteres');return new TextEncoder().encode(s)}
const issuer='fechou-public-booking'
async function sign(payload:Record<string,unknown>,expires='7d') {return new SignJWT(payload).setProtectedHeader({alg:'HS256'}).setIssuer(issuer).setAudience('public-booking').setJti(randomUUID()).setIssuedAt().setExpirationTime(expires).sign(secret())}
async function verify(token:string,purpose:string){
  try{const {payload}=await jwtVerify(token,secret(),{algorithms:['HS256'],issuer,audience:'public-booking'});if(payload.purpose!==purpose||typeof payload.actorId!=='string')throw new Error('Wrong purpose');return payload}catch{throw new UnauthorizedError('Autorização pública ausente ou expirada')}
}
export async function publicActor(request:Request):Promise<string>{
  const token=(request.headers.get('cookie')??'').split(';').map(v=>v.trim()).find(v=>v.startsWith(cookieName+'='))?.slice(cookieName.length+1)
  if(!token)throw new UnauthorizedError('Abra a página pública para iniciar a reserva')
  return (await verify(token,'public-actor')).actorId as string
}
export async function publicActorCookie(request:Request){
  let actorId:string
  try{actorId=await publicActor(request)}catch{actorId=`public:${randomUUID()}`}
  const token=await sign({purpose:'public-actor',actorId})
  return `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800${process.env.NODE_ENV==='production'?'; Secure':''}`
}
export async function bookingGrant(actorId:string,salonId:string,bookingId:string){return sign({purpose:'booking-access',actorId,salonId,bookingId})}
export async function bookingActor(token:string,bookingId:string){
  const p=await verify(token,'booking-access')
  if(p.bookingId!==bookingId||typeof p.salonId!=='string')throw new ForbiddenError('Autorização não pertence a este agendamento')
  return {salonId:p.salonId,actorId:p.actorId as string,role:'public' as const,bookingId}
}
export async function customerGrant(salonId:string,clienteId:string){return sign({purpose:'customer-profile',actorId:`cliente:${clienteId}`,salonId,clienteId},'30m')}
export async function customerIdentity(token:string) {
 const p=await verify(token,'customer-profile')
 if(typeof p.salonId!=='string'||typeof p.clienteId!=='string') throw new UnauthorizedError()
 return {salonId:p.salonId,clienteId:p.clienteId}
}
export function bearerToken(request:Request) {return request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1]??''}
export async function personalLinkToken(salonId:string,clienteId:string){return sign({purpose:'personal-link',actorId:`cliente:${clienteId}`,salonId,clienteId},'30d')}
export async function personalLinkIdentity(token:string) {
 const p=await verify(token,'personal-link')
 if(typeof p.salonId!=='string'||typeof p.clienteId!=='string') throw new UnauthorizedError()
 return {salonId:p.salonId,clienteId:p.clienteId}
}
