import {ClientesUseCases, buildCustomerHistoryResult} from './application/use-cases/ClientesUseCases'
import {PrismaClientesRepository} from './infrastructure/PrismaClientesRepository'
export const clientes=new ClientesUseCases(new PrismaClientesRepository())
export {buildCustomerHistoryResult}
export {retention} from './domain/RetentionPolicy'
export {brazilPhone,normalizePhone} from './domain/PhoneNormalizer'
export type {
 ClienteTx,
 CustomerHistorySnapshot,
 CustomerWrite,
 ICustomerHistoryRead,
} from './application/ports/IClientesRepository'
