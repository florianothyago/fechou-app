import { profissionais_GET, profissionais_POST, profissionais_PUT, profissionais_DELETE } from './actions/profissionais'
import { servicos_GET, servicos_POST, servicos_PUT, servicos_DELETE } from './actions/servicos'
import { adicionais_GET, adicionais_POST, adicionais_PUT, adicionais_DELETE } from './actions/adicionais'
import { reguas_GET, reguas_POST, reguas_PUT, reguas_DELETE } from './actions/reguas'
import { upsell_POST, upsell_DELETE } from './actions/upsell'
import { reguasServico_GET } from './actions/reguasServico'
import { servicosProfissional_GET } from './actions/servicosProfissional'
import { db } from '@/lib/db'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import { NotFoundError } from '@/shared/errors/domain-errors'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import type { ICatalogoRepository } from '../application/ports/ICatalogoRepository'
const actions:Record<string,(ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,params:Record<string,string>,tx:import('@prisma/client').Prisma.TransactionClient)=>Promise<any>>={'profissionais:GET':profissionais_GET,'profissionais:POST':profissionais_POST,'profissionais:PUT':profissionais_PUT,'profissionais:DELETE':profissionais_DELETE,'servicos:GET':servicos_GET,'servicos:POST':servicos_POST,'servicos:PUT':servicos_PUT,'servicos:DELETE':servicos_DELETE,'adicionais:GET':adicionais_GET,'adicionais:POST':adicionais_POST,'adicionais:PUT':adicionais_PUT,'adicionais:DELETE':adicionais_DELETE,'reguas:GET':reguas_GET,'reguas:POST':reguas_POST,'reguas:PUT':reguas_PUT,'reguas:DELETE':reguas_DELETE,'upsell:POST':upsell_POST,'upsell:DELETE':upsell_DELETE,'reguasServico:GET':reguasServico_GET,'servicosProfissional:GET':servicosProfissional_GET}
export class PrismaCatalogoRepository implements ICatalogoRepository{
 async execute(resource:string,method:string,ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,params:Record<string,string>){
  if(!ctx.salonId)throw new NotFoundError('Salão ausente')
  const action=actions[resource+':'+method];if(!action)throw new NotFoundError('Operação de catálogo não encontrada')
  return method==='GET'?action(ctx,input,query,params,db):withSerializableTx(db,tx=>action(ctx,input,query,params,tx))
 }
}
