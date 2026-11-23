export interface IdentityInput { nome?: string; email?: string; senha?: string; nomeSalao?: string; slug?: string; profissionalId?: string; token?: string }
export interface SalonConfigInput { nome?: string; slug?: string; horaAbertura?: number; horaFechamento?: number; cicloRetornoPadraoDias?: number; cooldownPromoDias?: number; reativacaoAuto?: boolean; webhookUrl?: string | null; webhookSecret?: string | null }
export interface SessionClaims { userId: string; salonId: string; email: string; role: 'gestor' | 'profissional' | 'recepcionista'; profissionalId: string | null; sessionVersion: string }
export interface TeamUser { id: string; salonId: string; email: string; nome: string; papel: string; profissionalId: string | null; sessoesValidasDesde: Date | null }
export interface InviteClaims { redefinirUsuarioId?:string; sessionVersion?:string; iat?:number; convidadoPorId?:string; salonId: string; profissionalId?: string; email: string; role?: 'profissional' | 'recepcionista' }
import type { IUnitOfWork } from '@/shared/application/ports/IUnitOfWork';
import type { TenantRequestContext } from '@/shared/http/tenant-context';
import type { AcceptResult,ConfigResult,IdentityProfessional,IdentityUser,InviteTargetResult,MeResult,OnboardingResult,RegisterResult,SalonResult,SalonSummary,UserByEmailResult } from './IdentidadeResults';
import type { ActiveIdentitySnapshot, IdentitySalonSnapshot, NormalizedSalonChanges } from '../../domain/IdentityPolicy'
export type { IdentitySalonSnapshot, NormalizedSalonChanges }
export interface RegistrationTx {
 emailTaken(email: string): Promise<boolean>
 slugTaken(slug: string): Promise<boolean>
 insertSalon(nome: string, slug: string): Promise<SalonSummary>
 insertManager(salonId: string, input: { nome: string; email: string; senhaHash: string }): Promise<IdentityUser>
}
export interface IdentityTx {
 activeProfessional(id: string): Promise<IdentityProfessional | null>
 emailTaken(email: string): Promise<boolean>
 professionalHasUser(id: string): Promise<boolean>
 insertReceptionistUser(input: { nome: string; email: string; senhaHash: string }): Promise<IdentityUser>
 insertProfessionalUser(input: { profissionalId: string; nome: string; email: string; senhaHash: string }): Promise<IdentityUser>
 salon(): Promise<IdentitySalonSnapshot | null>
 slugTakenByOtherSalon(slug: string): Promise<boolean>
 updateSalon(value: NormalizedSalonChanges): Promise<ConfigResult>
}
export interface IIdentidadeRepository {
 registrationUnitOfWork(): IUnitOfWork<RegistrationTx>
 identityUnitOfWork(ctx: TenantRequestContext): IUnitOfWork<IdentityTx>
 salon(salonId:string):Promise<SalonResult>
 userByEmail(email:string):Promise<UserByEmailResult>
 register(input:{nome:string;email:string;senhaHash:string;nomeSalao:string;slug:string}):Promise<RegisterResult>
 registerInvite?(salonId:string,profissionalId:string,expiraEm:Date):Promise<void>
 inviteDetails?(salonId:string,profissionalId:string,convidadoPorId?:string):Promise<{whatsapp:string|null;convidadoPor:{nome:string}|null}>
 inviteTarget(salonId:string,profissionalId:string,email:string):Promise<InviteTargetResult>
 inviteIssuerCutoff(salonId: string, issuerId?: string): Promise<{ sessoesValidasDesde: Date | null } | null>
 accept(salonId:string,profissionalId:string,email:string,passwordHash:string):Promise<AcceptResult>
 me(ctx:TenantRequestContext):Promise<MeResult>
 teamUsers(salonId:string):Promise<TeamUser[]>
 teamUser(salonId:string,alvo:{usuarioId?:string;profissionalId?:string}):Promise<TeamUser|null>
 resetPassword(salonId:string,usuarioId:string,email:string,senhaHash:string,now:Date,expected:Date|null):Promise<TeamUser>
 activeIdentity(ctx:TenantRequestContext):Promise<ActiveIdentitySnapshot | null>
 config(ctx:TenantRequestContext,input?:SalonConfigInput):Promise<ConfigResult>
 onboarding(ctx:TenantRequestContext):Promise<OnboardingResult>
}
export interface IIdentityCrypto {
 expiredInvite?(token:string):Promise<InviteClaims|null>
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
