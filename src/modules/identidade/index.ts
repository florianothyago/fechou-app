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

import { PrismaConfiguracoesRepository } from './infrastructure/PrismaConfiguracoesRepository'
import { isConfigSecao, validarSecao } from './application/configuracoes'
import { requireRole } from '@/shared/http/tenant-context'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { ValidationError } from '@/shared/errors/domain-errors'
const configuracoesRepo = new PrismaConfiguracoesRepository()
export const configuracoes = {
 async get(ctx:TenantRequestContext, secao:string) { requireRole(ctx,['gestor']); await identidade.authorizeActiveSession(ctx); if (!isConfigSecao(secao)) throw new ValidationError('Seção inválida'); return configuracoesRepo.get(ctx,secao) },
 async put(ctx:TenantRequestContext, secao:string, data:unknown) { requireRole(ctx,['gestor']); await identidade.authorizeActiveSession(ctx); if (!isConfigSecao(secao)) throw new ValidationError('Seção inválida'); return configuracoesRepo.update(ctx,secao,validarSecao(secao,data)) },
 async historico(ctx:TenantRequestContext) { requireRole(ctx,['gestor']); await identidade.authorizeActiveSession(ctx); return configuracoesRepo.historico(ctx) },
}
import { validarEscala } from './application/escala'
import { lerEscala, salvarEscala } from './infrastructure/PrismaEscalaRepository'
export async function obterEscala(ctx:TenantRequestContext,id:string) { requireRole(ctx,['gestor']); await identidade.authorizeActiveSession(ctx); return lerEscala(ctx,id) }
export async function atualizarEscala(ctx:TenantRequestContext,id:string,input:unknown) { requireRole(ctx,['gestor']); await identidade.authorizeActiveSession(ctx); return salvarEscala(ctx,id,validarEscala(input)) }
