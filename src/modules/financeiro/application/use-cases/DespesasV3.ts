import { z } from 'zod'
import { requireRole,type TenantRequestContext } from '@/shared/http/tenant-context'
import { centavos,reais,validarDataCaixa } from './CaixaV3'
import { ValidationError } from '@/shared/errors/domain-errors'
import { instantToCivilDate,toInstant,toIanaTimeZone } from '@/shared/civil-time'
export function despesaLegada(row:{id:string;descricao:string;valor:number;createdAt:Date},zone:string|null){
 const data=zone?instantToCivilDate(toInstant(row.createdAt),toIanaTimeZone(zone)):row.createdAt.toISOString().slice(0,10)
 return {id:`legado:${row.id}`,descricao:row.descricao,valorCentavos:-centavos(row.valor),origem:'desconhecida',tipo:'variavel',categoria:'Outras (antigas)',competencia:data.slice(0,7),pagaEm:new Date(data+'T00:00:00Z'),recorrenteId:null,criadaEm:row.createdAt}
}
const money=z.number().finite().nonnegative().refine(n=>Math.abs(n*100-centavos(n))<0.00001)
const mesSchema=z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)
export function validarMes(mes:string){if(!mesSchema.safeParse(mes).success)throw new ValidationError('Mês inválido');return mes}
const base={descricao:z.string().trim().min(1).max(500),origem:z.enum(['gaveta','pix','cartao']),categoria:z.string().trim().min(1).max(80).default('Outros')}
export function validarDespesa(input:unknown){
 const parsed=z.object({...base,valor:money.positive(),tipo:z.enum(['fixa','variavel']),competencia:mesSchema,pagaEm:z.string()}).strict().safeParse(input)
 if(!parsed.success)throw new ValidationError('Despesa inválida')
 validarDataCaixa(parsed.data.pagaEm)
 const {valor,...d}=parsed.data;return {...d,valorCentavos:centavos(valor)}
}
export function validarRecorrente(input:unknown){
 const r=z.object({...base,id:z.string().min(1).optional(),valor:money.positive().nullable(),diaDoMes:z.number().int().min(1).max(31),ativa:z.boolean()}).strict().safeParse(input)
 if(!r.success)throw new ValidationError('Recorrência inválida')
 const {valor,...d}=r.data;return {...d,valorCentavos:valor===null?null:centavos(valor)}
}
export function vencimentoRecorrente(mes:string,dia:number){validarMes(mes);const [y,m]=mes.split('-').map(Number);return `${mes}-${String(Math.min(dia,new Date(Date.UTC(y,m,0)).getUTCDate())).padStart(2,'0')}`}
export type DespesaWrite=ReturnType<typeof validarDespesa>&{recorrenteId?:string}
export type DespesaRegistro={id:string;descricao:string;valorCentavos:number;origem:string;tipo:string;categoria?:string;competencia:string;pagaEm:Date|null;recorrenteId:string|null;criadaEm:Date}
export type RecorrenteRegistro={id:string;descricao:string;valorCentavos:number|null;diaDoMes:number;origem:string;ativa:boolean;categoria?:string}
export const despesaDTO=(d:DespesaRegistro)=>({id:d.id,descricao:d.descricao,valor:reais(d.valorCentavos),origem:d.origem,tipo:d.tipo,...(d.categoria?{categoria:d.categoria}:{}),competencia:d.competencia,pagaEm:d.pagaEm?.toISOString().slice(0,10)??null,recorrenteId:d.recorrenteId,criadaEm:d.criadaEm.toISOString()})
export interface DespesasTx {
 hoje(now:Date):Promise<string>
 criar(input:DespesaWrite,now:Date):Promise<DespesaRegistro>
 listar(mes:string):Promise<DespesaRegistro[]>
 recorrentes():Promise<RecorrenteRegistro[]>
 salvarRecorrente(input:ReturnType<typeof validarRecorrente>):Promise<RecorrenteRegistro>
 jaLancada(id:string,mes:string):Promise<boolean>
}
export interface DespesasRepo{run<T>(salonId:string,ctx:TenantRequestContext|null,fn:(tx:DespesasTx)=>Promise<T>):Promise<T>}
export class DespesasV3 {
 constructor(private readonly repo:DespesasRepo,private readonly clock=()=>new Date()){}
 criar(ctx:TenantRequestContext,input:unknown){requireRole(ctx,['gestor']);const d=validarDespesa(input);return this.repo.run(ctx.salonId,ctx,async tx=>despesaDTO(await tx.criar(d,this.clock())))}
 listar(ctx:TenantRequestContext,mes:string){requireRole(ctx,['gestor']);validarMes(mes);return this.repo.run(ctx.salonId,ctx,async tx=>{
  const [rows,r]=await Promise.all([tx.listar(mes),tx.recorrentes()]);const itens=rows.map(despesaDTO)
  const sum=(tipo?:string)=>reais(rows.filter(x=>!tipo||x.tipo===tipo).reduce((s,x)=>s+x.valorCentavos,0))
  return {itens,total:sum(),porTipo:{fixa:sum('fixa'),variavel:sum('variavel')},lembretes:r.filter(x=>x.ativa&&x.valorCentavos===null).map(x=>({recorrenteId:x.id,descricao:x.descricao,dia:x.diaDoMes}))}
 })}
 recorrentes(ctx:TenantRequestContext){requireRole(ctx,['gestor']);return this.repo.run(ctx.salonId,ctx,async tx=>(await tx.recorrentes()).map(({valorCentavos,...r})=>({...r,valor:valorCentavos===null?null:reais(valorCentavos)})))}
 salvarRecorrente(ctx:TenantRequestContext,input:unknown){requireRole(ctx,['gestor']);const r=validarRecorrente(input);return this.repo.run(ctx.salonId,ctx,async tx=>{const {valorCentavos,...d}=await tx.salvarRecorrente(r);return {...d,valor:valorCentavos===null?null:reais(valorCentavos)}})}
 processar(salonId:string,ctx:TenantRequestContext|null=null,competencia?:string){if(ctx)requireRole(ctx,['gestor']);if(ctx&&ctx.salonId!==salonId)throw new ValidationError('Salão inválido');return this.repo.run(salonId,ctx,async tx=>{
  const now=this.clock(),hoje=await tx.hoje(now),mes=competencia === undefined ? hoje.slice(0,7) : validarMes(competencia)
  if (mes > hoje.slice(0,7)) throw new ValidationError('Competência futura')
  let criadas=0
  for(const r of (await tx.recorrentes()).filter(x=>x.ativa&&x.valorCentavos!==null)){
   const pagaEm=vencimentoRecorrente(mes,r.diaDoMes)
   if(pagaEm>hoje||await tx.jaLancada(r.id,mes))continue
   await tx.criar({descricao:r.descricao,origem:r.origem as 'gaveta'|'pix'|'cartao',categoria:r.categoria??'Outros',tipo:'fixa',competencia:mes,pagaEm,valorCentavos:r.valorCentavos!,recorrenteId:r.id},now);criadas++
  }
  return {criadas,competencia:mes}
 })}
}
