import {CatalogoUseCases} from './application/use-cases/CatalogoUseCases'
import {PrismaCatalogoRepository} from './infrastructure/PrismaCatalogoRepository'
export const catalogo=new CatalogoUseCases(new PrismaCatalogoRepository())
