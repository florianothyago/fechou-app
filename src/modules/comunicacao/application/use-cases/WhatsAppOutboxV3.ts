import { ConflictError,ValidationError } from '@/shared/errors/domain-errors'
import { normalizeWhatsApp } from '../../domain/MessagePolicy'
import { z } from 'zod'
const tipos=['CONFIRMACAO','LEMBRETE','ALTERACAO','POS_ATENDIMENTO','REATIVACAO','PROMOCAO','DIRETA','ANIVERSARIO','LISTA_ESPERA'] as const
export function validarModeloMeta(input:unknown){
 const r=z.object({tipoMensagem:z.enum(tipos),nome:z.string().regex(/^[a-z0-9_]{1,128}$/),idioma:z.literal('pt_BR'),variaveis:z.array(z.enum(['cliente','servico','data','salao','link'])).max(5),aprovado:z.boolean()}).strict().safeParse(input)
 if(!r.success||new Set(r.data.variaveis).size!==r.data.variaveis.length)throw new ValidationError('Modelo Meta inválido')
 return r.data
}
type Modelo={nome:string;idioma:string;variaveis:string[];aprovado:boolean}
export type EntregaInput={mensagemId:string;salonId:string;tipo:string;telefone:string;texto:string;ultimaEntrada:Date|null;modelo:Modelo|null;variaveis:Record<string,string>;now:Date}
export function prepararEntregaWhatsApp(input:EntregaInput){
 const telefone=normalizeWhatsApp(input.telefone);if(!telefone)throw new ValidationError('Destino WhatsApp inválido')
 const categoria=['PROMOCAO','REATIVACAO','ANIVERSARIO'].includes(input.tipo)?'marketing' as const:input.tipo==='DIRETA'?'service' as const:'utility' as const
 const delta=input.ultimaEntrada?input.now.getTime()-input.ultimaEntrada.getTime():Infinity,dentro=delta>=0&&delta<86400000
 let modelo:null|{nome:string;idioma:string;variaveis:string[]}=null
 if(!dentro){
  const m=input.modelo;if(!m||!m.aprovado||!m.nome||m.idioma!=='pt_BR')throw new ConflictError('Modelo Meta aprovado obrigatório','MODELO_META_NAO_APROVADO')
  if(m.variaveis.some(k=>!input.variaveis[k]))throw new ConflictError('Dados do modelo indisponíveis','MODELO_META_VARIAVEIS_INDISPONIVEIS')
  modelo={nome:m.nome,idioma:m.idioma,variaveis:m.variaveis.map(k=>input.variaveis[k])}
 }
 return {mensagemId:input.mensagemId,salonId:input.salonId,canal:'WHATSAPP_API' as const,categoria,destino:{telefoneE164:telefone},modelo,texto:input.texto,tipo:input.tipo}
}
