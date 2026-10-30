import { civilDayBounds, instantToCivilDate, toCivilDate, toIanaTimeZone, toInstant } from '@/shared/civil-time'
import { ConflictError, ValidationError } from '@/shared/errors/domain-errors'
import { requireRole, type TenantRequestContext } from '@/shared/http/tenant-context'
export function validarDataCaixa(value:string){try{return toCivilDate(value)}catch{throw new ValidationError('Data inválida')}}
export const formasCaixa=['dinheiro','pix','debito','credito_vista','credito_parcelado'] as const
export type FormaCaixa=typeof formasCaixa[number]
export const centavos=(n:number)=>Math.round(n*100)
export const reais=(n:number)=>n/100
export function boundsCaixa(data:string,zone:string|null){const d=validarDataCaixa(data);return zone?civilDayBounds(d,toIanaTimeZone(zone)):{start:new Date(data+'T00:00:00Z'),end:new Date(new Date(data+'T00:00:00Z').getTime()+86400000)}}
export function diaCaixa(instant:Date,zone:string|null,fechamentos:{data:string;fechadoEm:Date}[],baseDate?:string){
 let data=baseDate??(zone?instantToCivilDate(toInstant(instant),toIanaTimeZone(zone)):instant.toISOString().slice(0,10))
 for(let i=0;i<=fechamentos.length;i++) {const fechado=fechamentos.find(x=>x.data===data);if(!fechado||instant<fechado.fechadoEm)return data;data=new Date(new Date(data+'T00:00Z').getTime()+86400000).toISOString().slice(0,10)}
 return data
}
export type CaixaDados={trocoInicial:number;entradas:{id:string;forma:string;valor:number;ocorridoEm:Date;tipo?:'aluguel';cliente?:{id:string;nome:string};servico?:{id:string;nome:string};profissional?:{id:string;nome:string};gorjeta?:number}[];despesasDia?:{id:string;descricao:string;origem:string;valor:number}[];despesasGaveta:number;repasses:number;comandasAbertas:{agendamentoId:string;cliente:{id:string;nome:string};profissional:{id:string;nome:string};valorPrevisto:number;servico?:{id:string;nome:string};horario?:string}[];tardios:{pagamentoId:string;valor:number;forma:string;ocorridoEm:string}[]}
export type CaixaForma={forma:FormaCaixa;esperado:number;informado:number;diferenca:number;motivo:string|null}
export function montarCaixaDia(data:string,d:CaixaDados){
 const entradas=formasCaixa.map(forma=>({forma,valor:reais(d.entradas.filter(x=>x.forma===forma).reduce((s,x)=>s+centavos(x.valor),0)),quantidade:d.entradas.filter(x=>x.forma===forma).length}))
 if(d.entradas.some(x=>!formasCaixa.includes(x.forma as FormaCaixa)))throw new ValidationError('Forma de pagamento histórica desconhecida')
 return {data,fechado:false,entradas,pagamentos:d.entradas.filter(x=>x.cliente&&x.servico&&x.profissional).map(x=>({pagamentoId:x.id,ocorridoEm:x.ocorridoEm.toISOString(),cliente:x.cliente!,servico:x.servico!,profissional:x.profissional!,forma:x.forma,valor:x.valor,gorjeta:x.gorjeta??0})),recebido:{valor:reais(entradas.reduce((s,x)=>s+centavos(x.valor),0)),quantidade:d.entradas.filter(x=>x.tipo!=='aluguel').length},gorjetas:reais(d.entradas.reduce((s,x)=>s+centavos(x.gorjeta??0),0)),despesasDia:d.despesasDia??[],despesasGaveta:d.despesasGaveta,repasses:d.repasses,comandasAbertas:d.comandasAbertas,trocoInicial:d.trocoInicial,esperado:entradas.map(e=>({forma:e.forma,valor:reais(centavos(e.valor)+(e.forma==='dinheiro'?centavos(d.trocoInicial)-centavos(d.despesasGaveta):e.forma==='pix'?-centavos(d.repasses):0))})),fechamento:null as null|{fechadoEm:string;fechadoPor:{id:string;nome:string};formas:CaixaForma[]},tardios:d.tardios}
}
export type CaixaDia=ReturnType<typeof montarCaixaDia>
export interface CaixaTx {
 ajustar?(data:string,forma:FormaCaixa,valorCentavos:number,motivo:string):Promise<{id:string}>
 listarAjustes?(data:string):Promise<unknown[]>

 carregar(data:string):Promise<{snapshot:CaixaDia|null;fechado:boolean;legadoTotal?:number;dados:CaixaDados;timeZone:string|null}>
 gravar(data:string,dia:CaixaDia,formas:CaixaForma[],now:Date):Promise<{id:string;usuario:{id:string;nome:string}}>
 salvarSnapshot(id:string,dia:CaixaDia):Promise<void>
 publicar(id:string,data:string,temDiferenca:boolean,now:Date):Promise<void>
}
export interface CaixaRepo {run<T>(ctx:TenantRequestContext,fn:(tx:CaixaTx)=>Promise<T>):Promise<T>}
export class CaixaV3 {
 constructor(private readonly repo:CaixaRepo,private readonly clock=()=>new Date()){}
 ajustes(ctx:TenantRequestContext,data:string){requireRole(ctx,['gestor']);validarDataCaixa(data);return this.repo.run(ctx,tx=>tx.listarAjustes!(data))}
 ajustar(ctx:TenantRequestContext,input:unknown){
  requireRole(ctx,['gestor']);const b=input as {data:string;forma:FormaCaixa;valor:number;motivo:string}
  if(!b||!formasCaixa.includes(b.forma)||!Number.isFinite(b.valor)||!b.valor||Math.abs(b.valor*100-centavos(b.valor))>0.00001||typeof b.motivo!=='string'||!b.motivo.trim()||b.motivo.length>2000)throw new ValidationError('Informe forma, valor e motivo do ajuste')
  validarDataCaixa(b.data)
  return this.repo.run(ctx,async tx=>{const d=await tx.carregar(b.data);if(!d.fechado)throw new ValidationError('Ajuste exige caixa fechado');return tx.ajustar!(b.data,b.forma,centavos(b.valor),b.motivo.trim())})
 }
 previa(ctx:TenantRequestContext,input:unknown){
  requireRole(ctx,['gestor']);const body=input as {data?:unknown;formas?:unknown}
  if(!body||typeof body.data!=='string'||!Array.isArray(body.formas))throw new ValidationError('Informe data e todas as formas')
  const data=validarDataCaixa(body.data),items=body.formas as {forma:string;informado:number}[]
  if(items.length!==5||new Set(items.map(x=>x?.forma)).size!==5||items.some(x=>!x||!formasCaixa.includes(x.forma as FormaCaixa)||!Number.isFinite(x.informado)||x.informado<0||Math.abs(x.informado*100-centavos(x.informado))>0.00001))throw new ValidationError('Formas inválidas')
  return this.repo.run(ctx,async tx=>{const d=await tx.carregar(data);if(d.fechado)throw new ConflictError('Caixa já fechado','CAIXA_JA_FECHADO');const dia=montarCaixaDia(data,d.dados);return {data,formas:dia.esperado.map(x=>{const informado=items.find(i=>i.forma===x.forma)!.informado;return {...x,esperado:x.valor,informado,diferenca:reais(centavos(informado)-centavos(x.valor))}})}})
 }
 ler(ctx:TenantRequestContext,data:string){requireRole(ctx,['gestor']);validarDataCaixa(data);return this.repo.run(ctx,async tx=>{const d=await tx.carregar(data);if(d.snapshot)return d.snapshot;if(d.fechado){if(d.legadoTotal===undefined)throw new ConflictError('Total do caixa antigo indisponível');return {data,fechado:true as const,legado:true as const,total:d.legadoTotal,descricao:'Fechamento antigo, sem detalhe'}}return montarCaixaDia(data,d.dados)})}
 fechar(ctx:TenantRequestContext,input:unknown){
 requireRole(ctx,['gestor'])
 const body=input as {data?:unknown;formas?:unknown;motivo?:unknown}
 if(!body||typeof body.data!=='string'||!Array.isArray(body.formas)) throw new ValidationError('Informe data e todas as formas')
 const data=validarDataCaixa(body.data),items=body.formas as {forma:string;informado:number}[]
 if(items.length!==5||new Set(items.map(x=>x?.forma)).size!==5||items.some(x=>!x||!formasCaixa.includes(x.forma as FormaCaixa)||!Number.isFinite(x.informado)||x.informado<0||Math.abs(x.informado*100-centavos(x.informado))>0.00001))throw new ValidationError('Informe cada forma uma vez com valor monetário válido')
 if(body.motivo!==undefined&&(typeof body.motivo!=='string'||body.motivo.length>2000))throw new ValidationError('Motivo inválido')
 return this.repo.run(ctx,async tx=>{
  const loaded=await tx.carregar(data),now=this.clock()
  if(loaded.fechado) throw new ConflictError('Caixa já fechado','CAIXA_JA_FECHADO')
  const hoje=loaded.timeZone?instantToCivilDate(toInstant(now),toIanaTimeZone(loaded.timeZone)):now.toISOString().slice(0,10)
  if(data>hoje)throw new ValidationError('Não é possível fechar caixa futuro')
  const dia=montarCaixaDia(data,loaded.dados),motivo=typeof body.motivo==='string'?body.motivo.trim():''
  const formas=dia.esperado.map(x=>{const informado=items.find(i=>i.forma===x.forma)!.informado,diferenca=reais(centavos(informado)-centavos(x.valor));return {forma:x.forma,esperado:x.valor,informado,diferenca,motivo:diferenca?motivo||null:null}})
  if(formas.some(x=>x.diferenca&&!motivo))throw new ValidationError('Motivo obrigatório para diferença','MOTIVO_OBRIGATORIO')
  const saved=await tx.gravar(data,dia,formas,now)
  const result={...dia,fechado:true,fechamento:{fechadoEm:now.toISOString(),fechadoPor:saved.usuario,formas}}
  await tx.salvarSnapshot(saved.id,result);await tx.publicar(saved.id,data,formas.some(x=>x.diferenca!==0),now)
  return result
 })
 }
}
