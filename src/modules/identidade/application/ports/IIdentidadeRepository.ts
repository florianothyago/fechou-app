export interface IdentityInput { nome?: string; email?: string; senha?: string; nomeSalao?: string; slug?: string; profissionalId?: string; token?: string }
export interface SalonConfigInput { nome?: string; slug?: string; horaAbertura?: number; horaFechamento?: number; cicloRetornoPadraoDias?: number; cooldownPromoDias?: number; reativacaoAuto?: boolean; webhookUrl?: string | null; webhookSecret?: string | null }
export interface SessionClaims { userId: string; salonId: string; email: string; role: 'gestor' | 'profissional'; profissionalId: string | null }
export interface InviteClaims { salonId: string; profissionalId: string; email: string }
import type { TenantRequestContext } from '@/shared/http/tenant-context';
import type { AcceptResult,ConfigResult,InviteTargetResult,MeResult,OnboardingResult,RegisterResult,SalonResult,UserByEmailResult } from './IdentidadeResults';
import type { ActiveIdentitySnapshot } from '../../domain/IdentityPolicy'
export interface IIdentidadeRepository {
 salon(salonId:string):Promise<SalonResult>
 userByEmail(email:string):Promise<UserByEmailResult>
 register(input:{nome:string;email:string;senhaHash:string;nomeSalao:string;slug:string}):Promise<RegisterResult>
 inviteTarget(salonId:string,profissionalId:string,email:string):Promise<InviteTargetResult>
 accept(salonId:string,profissionalId:string,email:string,passwordHash:string):Promise<AcceptResult>
 me(ctx:TenantRequestContext):Promise<MeResult>
 activeIdentity(ctx:TenantRequestContext):Promise<ActiveIdentitySnapshot | null>
 config(ctx:TenantRequestContext,input?:SalonConfigInput):Promise<ConfigResult>
 onboarding(ctx:TenantRequestContext):Promise<OnboardingResult>
}
export interface IIdentityCrypto {
 hash(password:string):Promise<string>;verify(password:string,hash:string):Promise<boolean>
 signSession(payload:SessionClaims):Promise<string>;signInvite(payload:InviteClaims):Promise<string>;verifyInvite(token:string):Promise<InviteClaims | null>
}
export interface RateLimitConsumeInput {
 scope: string
 key: string
 maxAttempts: number
 windowMs: number
}
export interface RateLimitDecision {
 allowed: boolean
 remaining: number
 retryAfterSeconds: number
}
export interface IIdentityRateLimiter {
 consume(input: RateLimitConsumeInput): Promise<RateLimitDecision>
 reset(scope: string, key: string): Promise<void>
}
export interface RecoveryTokenRecord {
 id: string
 userId: string
 salonId: string
 tokenHash: string
 expiresAt: Date
 usedAt: Date | null
}
export interface IPasswordRecoveryStore {
 save(record: RecoveryTokenRecord): Promise<void>
 consumeByHash(tokenHash: string, now: Date): Promise<RecoveryTokenRecord | null>
}
