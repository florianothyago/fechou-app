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
 pseudonymizeRateLimitKey,
 RateLimitExceededError,
} from './domain/IdentityPolicy'
export type {
 ActiveIdentitySnapshot,
 EmailCollisionGroup,
} from './domain/IdentityPolicy'
export const InMemoryIdentityRateLimiter = InMemoryIdentityRateLimiterImpl
export const InMemoryPasswordRecoveryStore = InMemoryPasswordRecoveryStoreImpl
export const prepareSingleUseRecoveryToken = prepareSingleUseRecoveryTokenImpl
export const verifyAndConsumeRecoveryToken = verifyAndConsumeRecoveryTokenImpl
export type {
 IIdentityRateLimiter,
 IPasswordRecoveryStore,
 RateLimitConsumeInput,
 RateLimitDecision,
 RecoveryTokenRecord,
} from './application/ports/IIdentidadeRepository'
export const identidade=new IdentidadeUseCases(new PrismaIdentidadeRepository(),identityCrypto)
