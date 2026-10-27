import {IdentidadeUseCases} from './application/use-cases/IdentidadeUseCases'
import {PrismaIdentidadeRepository} from './infrastructure/PrismaIdentidadeRepository'
import {identityCrypto} from './infrastructure/JosePasswordService'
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
export {
 InMemoryIdentityRateLimiter,
 InMemoryPasswordRecoveryStore,
 prepareSingleUseRecoveryToken,
 verifyAndConsumeRecoveryToken,
} from './infrastructure/InMemoryIdentityAbuseControl'
export type {
 IIdentityRateLimiter,
 IPasswordRecoveryStore,
 RateLimitConsumeInput,
 RateLimitDecision,
 RecoveryTokenRecord,
} from './application/ports/IIdentidadeRepository'
export const identidade=new IdentidadeUseCases(new PrismaIdentidadeRepository(),identityCrypto)
