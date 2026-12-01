import { retention } from '@/modules/clientes'
import { hookValidity } from '../../domain/MessagePolicy'
import { z } from 'zod'
import { requireRole,type TenantRequestContext } from '@/shared/http/tenant-context'
import { ConflictError,NotFoundError,ValidationError } from '@/shared/errors/domain-errors'
import { evaluateEligibility } from './ComunicacaoUseCases'
import { communicationCivil } from '../../domain/CommunicationTime'
import { whatsAppLink,normalizeWhatsApp,messageEligibility } from '../../domain/MessagePolicy'
import type { EligibilitySnapshot } from '../ports/ComunicacaoTx'
import { tiposModelos,renderModelo,validarModelos } from '../../domain/MessageTemplates'
export { tiposModelos,renderModelo,validarModelos } from '../../domain/MessageTemplates'
export function validarCampanha(input:unknown){
 const r=z.object({publico:z.enum(['todas','sumidas','servico','aniversariantes_mes']),servicoId:z.string().min(1).optional(),texto:z.string().trim().min(1).max(4000),canal:z.enum(['WHATSAPP_LINK','EMAIL']).default('WHATSAPP_LINK')}).strict().safeParse(input)
 if(!r.success||r.data.publico==='servico'&&!r.data.servicoId)throw new ValidationError('Público, texto ou canal inválidos')
 return r.data
}
export type CampaignInput=ReturnType<typeof validarCampanha>
export type Candidate=EligibilitySnapshot&{email:string|null;aniversarioDia:number|null;aniversarioMes:number|null}
export type ModeloV3={tipo:string;canal:string;ativo:boolean;texto:string;variaveis:string[]}
export type MensagemV3={telefoneDestino?:string;chaveIdempotencia?:string;id:string;clienteId:string;tipo:string;canal:string;status:string;conteudo:string;waMeUrl:string;agendamentoId:string|null;createdAt:Date;abertaEm:Date|null;enviadoEm:Date|null;motivoStatus:string|null;cliente:{id:string;nome:string;telefone:string};}
type Aniversariante = { id: string; nome: string; telefone: string; optOutComunicacao: boolean; ultimoContato: Date | null }
type MensagemAniversario = { clienteId: string; conteudo: string; waMeUrl: string; telefoneDestino: string; chaveIdempotencia: string }
type ResultadoAniversarios = { enfileiradas: number; motivo?: 'desabilitado' | 'antes_das_9h' | 'modelo_desabilitado' }

export interface MensagensTx {
 salon():Promise<{timeZone:string|null;nome:string;aniversarioAtivo:boolean;aniversarioTexto:string|null;cooldownPromoDias:number}>
 fila(data:string):Promise<MensagemV3[]>
 mensagem(id:string):Promise<MensagemV3|null>
 candidate(id:string):Promise<Candidate|null>
 candidatas(input:CampaignInput,now:Date):Promise<Candidate[]>
 aniversariantes(dia: number, mes: number): Promise<Aniversariante[]>
 enfileirarAniversarios(mensagens: MensagemAniversario[]): Promise<number>
 campanhaPorChave(key:string,input:CampaignInput):Promise<{campanhaId:string;enfileiradas:number}|null>
 campanha(input:CampaignInput,key:string):Promise<{id:string}>
 mensagemCriar(input:{clienteId:string;campanhaId?:string;tipo:string;canal:string;conteudo:string;waMeUrl:string;emailDestino?:string|null;telefoneDestino:string;key:string}):Promise<{id:string;criada:boolean}>
 validarOperacional(m:MensagemV3,now:Date):Promise<string|null|{type:string;payload:Record<string,unknown>;appointment:{status:string;dataHora:Date};occurredAt:Date;timeZone:string|null}>
 marcar(id:string,status:string,motivo:string|null,now:Date):Promise<void>
 modelos():Promise<ModeloV3[]>
 salvarModelos(modelos:ModeloV3[]):Promise<void>
 historico(cursor:string|null,clienteId:string|null):Promise<{itens:unknown[];nextCursor:string|null}>
}
export interface MensagensRepo{run<T>(salonId:string,ctx:TenantRequestContext|null,fn:(tx:MensagensTx)=>Promise<T>):Promise<T>}
const motivos:Record<string,string>={CONFIRMACAO:'confirmar',LEMBRETE:'lembrar',REATIVACAO:'reativar',ANIVERSARIO:'aniversario',POS_ATENDIMENTO:'avaliar',LISTA_ESPERA:'lista_espera'}
export class MensagensV3{
 constructor(private readonly repo:MensagensRepo,private readonly clock=()=>new Date()){}
 fila(ctx:TenantRequestContext,data?:string){requireRole(ctx,['gestor','recepcionista']);return this.repo.run(ctx.salonId,ctx,async tx=>{
  const salon=await tx.salon(),dia=data??communicationCivil(this.clock(),salon.timeZone).toISOString().slice(0,10)
  if(!/^\d{4}-\d{2}-\d{2}$/.test(dia)||new Date(dia+'T00:00Z').toISOString().slice(0,10)!==dia)throw new ValidationError('Data inválida')
  const itens=(await tx.fila(dia)).filter(m=>motivos[m.tipo]).map(m=>({id:m.id,motivo:motivos[m.tipo],cliente:m.cliente,texto:m.conteudo,whatsappUrl:m.waMeUrl,status:m.status,motivoBloqueio:m.motivoStatus}))
  return {itens,porMotivo:Object.fromEntries(Object.values(motivos).map(m=>[m,itens.filter(x=>x.motivo===m).length]))}
 })}
 aberta(ctx:TenantRequestContext,id:string){requireRole(ctx,['gestor','recepcionista']);return this.repo.run(ctx.salonId,ctx,async tx=>{
  const m=await tx.mensagem(id);if(!m)throw new NotFoundError('Mensagem não encontrada')
  if(m.canal!=='WHATSAPP_LINK')throw new ValidationError('Mensagem não é de abertura manual')
  if(m.status==='ABERTA_WHATSAPP')return {status:'ABERTA_WHATSAPP'}
  if(m.status!=='PENDENTE')throw new ConflictError('Mensagem não está pendente')
  const op=await tx.validarOperacional(m,this.clock()),opReason=typeof op==='string'?op:op?hookValidity(op.type,op.payload,op.appointment,op.occurredAt,this.clock(),op.timeZone):null
  const c=await tx.candidate(m.clienteId),modelo=(await tx.modelos()).find(x=>x.tipo===m.tipo&&x.canal==='WHATSAPP'),reason=(modelo&&!modelo.ativo?'MODELO_DESATIVADO':null)??opReason??(c&&m.telefoneDestino&&normalizeWhatsApp(c.customer.telefone)!==normalizeWhatsApp(m.telefoneDestino)?'DESTINO_ALTERADO':null)??(c?evaluateEligibility(c,m.tipo,this.clock()):'CLIENTE_NAO_ENCONTRADO')
  if(reason){await tx.marcar(id,'BLOQUEADO_REGRA',reason,this.clock());return {status:'BLOQUEADO_REGRA',motivoBloqueio:reason}}
  await tx.marcar(id,'ABERTA_WHATSAPP',null,this.clock());return {status:'ABERTA_WHATSAPP'}
 })}
 modelos(ctx:TenantRequestContext){requireRole(ctx,['gestor']);return this.repo.run(ctx.salonId,ctx,async tx=>{
  const rows=await tx.modelos()
  return tiposModelos.flatMap(tipo=>['WHATSAPP','EMAIL'].map(canal=>{const m=rows.find(x=>x.tipo===tipo&&x.canal===canal)??{tipo,canal,ativo:true,texto:tipo==='ANIVERSARIO'?'Feliz aniversário, {{cliente}}! Um abraço do {{salao}}.':'Olá {{cliente}}, mensagem do {{salao}}. {{link}}',variaveis:['cliente','salao','link']};return {...m,previa:renderModelo(m.texto,{cliente:'Cliente',servico:'Serviço',salao:'Seu salão',data:'30/10 às 10:00',link:'link da reserva'})}}))
 })}
 salvarModelos(ctx:TenantRequestContext,input:unknown){requireRole(ctx,['gestor']);const rows=validarModelos(input);return this.repo.run(ctx.salonId,ctx,async tx=>{await tx.salvarModelos(rows);return {ok:true}})}
 private async elegiveis(tx:MensagensTx,input:CampaignInput){
  const all=await tx.candidatas(input,this.clock()),elegiveis:Candidate[]=[],bloqueadas={cooldown:0,optOut:0,futuro:0,semTelefone:0}
  for(const c of all){if(input.publico==='sumidas'&&!retention({ativo:true,optOutComunicacao:false,telefone:c.customer.telefone,datasVisitasFinalizadasUTC:c.appointments.filter(a=>a.status==='finalizado').map(a=>a.dataHora),temAgendamentoFuturoAtivo:false,dataUltimoDisparoPromoOuReativacaoUTC:null,hojeUTC:communicationCivil(this.clock(),c.salon.timeZone),cicloDefaultSalaoDias:c.salon.cicloRetornoPadraoDias}).atrasadaParaRetorno)continue;const reason=evaluateEligibility(c,'PROMOCAO',this.clock(),input.canal);if(!reason)elegiveis.push(c);else if(reason==='COOLDOWN_RECENTE')bloqueadas.cooldown++;else if(reason==='OPT_OUT')bloqueadas.optOut++;else if(reason==='AGENDAMENTO_FUTURO_ATIVO')bloqueadas.futuro++;else bloqueadas.semTelefone++}
  return {elegiveis,bloqueadas}
 }
 previa(ctx:TenantRequestContext,input:unknown){requireRole(ctx,['gestor']);const d=validarCampanha(input);return this.repo.run(ctx.salonId,ctx,async tx=>{const r=await this.elegiveis(tx,d),s=await tx.salon();return {elegiveis:r.elegiveis.length,bloqueadas:r.bloqueadas,amostra:renderModelo(d.texto,{cliente:r.elegiveis[0]?.customer.nome??'Cliente',salao:s.nome,link:'',servico:'',data:''})}})}
 campanha(ctx:TenantRequestContext,input:unknown,key:string){requireRole(ctx,['gestor']);const d=validarCampanha(input);return this.repo.run(ctx.salonId,ctx,async tx=>{
  const replay=await tx.campanhaPorChave(key,d);if(replay)return replay
  const {elegiveis}=await this.elegiveis(tx,d),s=await tx.salon(),campaign=await tx.campanha(d,key)
  let enfileiradas=0
  for(const c of elegiveis){const texto=renderModelo(d.texto,{cliente:c.customer.nome,salao:s.nome,link:'',servico:'',data:''});if((await tx.mensagemCriar({clienteId:c.customer.id,campanhaId:campaign.id,tipo:'PROMOCAO',canal:d.canal,conteudo:texto,waMeUrl:d.canal==='WHATSAPP_LINK'?whatsAppLink(c.customer.telefone,texto):'',telefoneDestino:c.customer.telefone,emailDestino:c.email,key:`campanha:${campaign.id}:${c.customer.id}:${d.canal}`})).criada)enfileiradas++}
  return {campanhaId:campaign.id,enfileiradas}
 })}
 direta(ctx:TenantRequestContext,input:unknown,key:string){
  requireRole(ctx,['gestor','recepcionista'])
  const r=z.object({clienteId:z.string().min(1),texto:z.string().trim().min(1).max(4000)}).strict().safeParse(input)
  if(!r.success)throw new ValidationError('Mensagem direta inválida')
  return this.repo.run(ctx.salonId,ctx,async tx=>{const c=await tx.candidate(r.data.clienteId);if(!c)throw new NotFoundError('Cliente não encontrada');const reason=evaluateEligibility(c,'PROMOCAO',this.clock());if(reason)throw new ConflictError(reason,'BLOQUEADO_REGRA');const saved=await tx.mensagemCriar({clienteId:c.customer.id,tipo:'PROMOCAO',canal:'WHATSAPP_LINK',conteudo:r.data.texto,waMeUrl:whatsAppLink(c.customer.telefone,r.data.texto),telefoneDestino:c.customer.telefone,key:`direta:${key}`});return {id:saved.id,preparada:true,whatsappUrl:whatsAppLink(c.customer.telefone,r.data.texto)}})
 }
 historico(ctx:TenantRequestContext,q:URLSearchParams){requireRole(ctx,['gestor']);return this.repo.run(ctx.salonId,ctx,tx=>tx.historico(q.get('cursor'),q.get('clienteId')))}
 aniversarios(salonId: string, ctx: TenantRequestContext | null = null): Promise<ResultadoAniversarios> {
  if (ctx) requireRole(ctx, ['gestor'])
  return this.repo.run(salonId, ctx, async tx => {
   const salon = await tx.salon()
   const local = communicationCivil(this.clock(), salon.timeZone)
   if (!salon.aniversarioAtivo) return { enfileiradas: 0, motivo: 'desabilitado' }
   if (local.getUTCHours() < 9) return { enfileiradas: 0, motivo: 'antes_das_9h' }
   const modelo = (await tx.modelos()).find(m => m.tipo === 'ANIVERSARIO' && m.canal === 'WHATSAPP')
   if (modelo && !modelo.ativo) return { enfileiradas: 0, motivo: 'modelo_desabilitado' }

   const dia = local.toISOString().slice(0, 10)
   const mensagens: MensagemAniversario[] = []
   for (const cliente of await tx.aniversariantes(local.getUTCDate(), local.getUTCMonth() + 1)) {
    const motivo = messageEligibility({
     tipo: 'ANIVERSARIO', telefone: cliente.telefone, ativo: true, optOut: cliente.optOutComunicacao,
     futuro: false, now: local, cooldownDias: salon.cooldownPromoDias,
     lastPromo: cliente.ultimoContato ? communicationCivil(cliente.ultimoContato, salon.timeZone) : null,
    })
    if (motivo) continue
    const texto = renderModelo(modelo?.texto ?? salon.aniversarioTexto ?? 'Feliz aniversário, {{cliente}}! {{salao}}',
     { cliente: cliente.nome, salao: salon.nome, link: '', data: dia, servico: '' })
    mensagens.push({
     clienteId: cliente.id, conteudo: texto, waMeUrl: whatsAppLink(cliente.telefone, texto),
     telefoneDestino: cliente.telefone, chaveIdempotencia: `aniversario:${dia}:${cliente.id}`,
    })
   }
   return { enfileiradas: mensagens.length ? await tx.enfileirarAniversarios(mensagens) : 0 }
  })
 }
}
