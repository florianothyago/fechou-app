import {IdentidadeUseCases} from './application/use-cases/IdentidadeUseCases'
import {PrismaIdentidadeRepository} from './infrastructure/PrismaIdentidadeRepository'
import {identityCrypto} from './infrastructure/JosePasswordService'
export { assertActiveIdentity } from './domain/IdentityPolicy'
export type { ActiveIdentitySnapshot } from './domain/IdentityPolicy'
export const identidade=new IdentidadeUseCases(new PrismaIdentidadeRepository(),identityCrypto)
