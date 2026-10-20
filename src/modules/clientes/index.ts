import {ClientesUseCases} from './application/use-cases/ClientesUseCases'
import {PrismaClientesRepository} from './infrastructure/PrismaClientesRepository'
export const clientes=new ClientesUseCases(new PrismaClientesRepository())
export {retention} from './domain/RetentionPolicy'
export {brazilPhone,normalizePhone} from './domain/PhoneNormalizer'
