import { z } from 'zod'
import { ValidationError } from '@/shared/errors/domain-errors'
import { requireRole,type TenantRequestContext } from '@/shared/http/tenant-context'
export function validarRegraRepasse(input:unknown){
 const result=z.object({frequencia:z.enum(['diaria','semanal','quinzenal','mensal']),diaSemana:z.number().int().min(0).max(6).nullable().optional(),hora:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),diasMes:z.array(z.number().int().min(1).max(31)).optional()}).strict().safeParse(input)
 if(!result.success)throw new ValidationError('Regra de repasse inválida')
 const r=result.data,diasMes=r.diasMes??(r.frequencia==='quinzenal'?[1,16]:r.frequencia==='mensal'?[1]:[])
 if(r.frequencia==='semanal'&&r.diaSemana==null||new Set(diasMes).size!==diasMes.length||diasMes.length!==(r.frequencia==='quinzenal'?2:r.frequencia==='mensal'?1:0))throw new ValidationError('Dias de vencimento inválidos')
 return {frequencia:r.frequencia,diaSemana:r.frequencia==='semanal'?r.diaSemana!:null,diasMes:[...diasMes].sort((a,b)=>a-b),hora:r.hora??'18:00'}
}
export interface RepassesRepo{salvar(ctx:TenantRequestContext,id:string,regra:ReturnType<typeof validarRegraRepasse>):Promise<ReturnType<typeof validarRegraRepasse>>;listar(ctx:TenantRequestContext):Promise<unknown[]>}
export class RepassesV3{
 constructor(private readonly repo:RepassesRepo){}
 salvar(ctx:TenantRequestContext,id:string,input:unknown){requireRole(ctx,['gestor']);if(!id)throw new ValidationError('Profissional obrigatória');return this.repo.salvar(ctx,id,validarRegraRepasse(input))}
 listar(ctx:TenantRequestContext){requireRole(ctx,['gestor']);return this.repo.listar(ctx)}
}
