import { db } from '@/lib/db'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { ForbiddenError, ValidationError } from '@/shared/errors/domain-errors'
export async function buscarClientesProfissional(ctx:TenantRequestContext,q:string) {
 if (ctx.role!=='profissional' || !ctx.profissionalId) throw new ForbiddenError()
 const term=q.trim()
 if (term.length<2) throw new ValidationError('Busca requer ao menos 2 caracteres')
 const rows=await db.cliente.findMany({where:{salonId:ctx.salonId,ativo:true,nome:{not:'Bloqueio de Horario'},OR:[{nome:{contains:term,mode:'insensitive'}},{telefone:{contains:term}}]},select:{id:true,nome:true,telefone:true,_count:{select:{agendamentos:{where:{salonId:ctx.salonId,status:'finalizado'}}}}},orderBy:{nome:'asc'},take:10})
 return rows.map(({id,nome,telefone,_count})=>({id,nome,telefone,visitas:_count.agendamentos}))
}
