import { z } from 'zod'
import { ValidationError } from '@/shared/errors/domain-errors'
export const tiposModelos=['CONFIRMACAO','LEMBRETE','REATIVACAO','ANIVERSARIO','POS_ATENDIMENTO','LISTA_ESPERA','PROMOCAO','ALTERACAO','RECIBO'] as const
export const variaveisModelo=['cliente','servico','data','salao','link']
export function renderModelo(texto:string,vars:Record<string,string>){return texto.replace(/\{\{\s*(\w+)\s*\}\}/g,(_m,key:string)=>vars[key]??'')}
export function validarModelos(input:unknown){
 const r=z.array(z.object({tipo:z.enum(tiposModelos),canal:z.enum(['WHATSAPP','EMAIL']),ativo:z.boolean(),texto:z.string().trim().min(1).max(4000),variaveis:z.array(z.string()).optional(),previa:z.string().optional()}).strict()).min(1).max(18).safeParse(input)
 if(!r.success)throw new ValidationError('Modelos inválidos')
 if(new Set(r.data.map(x=>x.tipo+':'+x.canal)).size!==r.data.length)throw new ValidationError('Modelo duplicado')
 for(const item of r.data)if([...item.texto.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].some(x=>!variaveisModelo.includes(x[1])))throw new ValidationError('Variável de modelo desconhecida')
 return r.data.map(({previa,variaveis,...x})=>({...x,variaveis:variaveisModelo.filter(v=>new RegExp('\\{\\{\\s*'+v+'\\s*\\}\\}').test(x.texto))}))
}
