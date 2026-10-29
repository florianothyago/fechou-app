import {IdentidadeUseCases} from './application/use-cases/IdentidadeUseCases'
import {PrismaIdentidadeRepository} from './infrastructure/PrismaIdentidadeRepository'
import {identityCrypto} from './infrastructure/JosePasswordService'
import {
 InMemoryIdentityRateLimiter as InMemoryIdentityRateLimiterImpl,
 InMemoryPasswordRecoveryStore as InMemoryPasswordRecoveryStoreImpl,
 prepareSingleUseRecoveryToken as prepareSingleUseRecoveryTokenImpl,
 verifyAndConsumeRecoveryToken as verifyAndConsumeRecoveryTokenImpl,
} from './infrastructure/InMemoryIdentityAbuseControl'
export {
 assertActiveIdentity,
 auditEmailCollisions,
 generateRecoveryTokenPair,
 hashRecoveryToken,
 normalizeEmail,
 normalizeSalonChanges,
 pseudonymizeRateLimitKey,
 RateLimitExceededError,
} from './domain/IdentityPolicy'
export type {
 ActiveIdentitySnapshot,
 EmailCollisionGroup,
 IdentitySalonSnapshot,
 NormalizedSalonChanges,
} from './domain/IdentityPolicy'
export const InMemoryIdentityRateLimiter = InMemoryIdentityRateLimiterImpl
export const InMemoryPasswordRecoveryStore = InMemoryPasswordRecoveryStoreImpl
export const prepareSingleUseRecoveryToken = prepareSingleUseRecoveryTokenImpl
export const verifyAndConsumeRecoveryToken = verifyAndConsumeRecoveryTokenImpl
export type {
 IdentityTx,
 IIdentityRateLimiter,
 IPasswordRecoveryStore,
 RateLimitConsumeInput,
 RateLimitDecision,
 RecoveryTokenRecord,
 RegistrationTx,
} from './application/ports/IIdentidadeRepository'
export const identidade=new IdentidadeUseCases(new PrismaIdentidadeRepository(),identityCrypto)

export { projetarPara } from './application/projetar-para'
