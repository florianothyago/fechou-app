import {CatalogoUseCases} from './application/use-cases/CatalogoUseCases'
import {PrismaCatalogoRepository} from './infrastructure/PrismaCatalogoRepository'
export const catalogo=new CatalogoUseCases(new PrismaCatalogoRepository())
export {
 prepareExtraUpdate,
 prepareExtraWrite,
 prepareProfessionalUpdate,
 prepareProfessionalWrite,
 prepareRuleUpdate,
 prepareRuleWrite,
 prepareServiceUpdate,
 prepareServiceWrite,
 validateCatalogCommand,
 validCatalogInput,
 validRule,
} from './domain/CatalogPolicy'
export type {
 CatalogExtraRow,
 CatalogoTx,
 CatalogProfessionalRow,
 CatalogServiceRow,
 ExtraWrite,
 ProfessionalWrite,
 RuleTarget,
 RuleWrite,
 ServiceWrite,
} from './application/ports/CatalogoContracts'
