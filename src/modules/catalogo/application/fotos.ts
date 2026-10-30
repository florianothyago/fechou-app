import { ConflictError, ValidationError } from '@/shared/errors/domain-errors'
export function proximaOrdem(ordens:number[]):number {
 const livre=[1,2,3].find(i=>!ordens.includes(i))
 if(!livre) throw new ConflictError('Limite de fotos atingido','LIMITE_FOTOS')
 return livre
}
export function validarOrdemFotos(input:unknown,ativas:string[]):string[] {
 if(!Array.isArray(input) || input.length!==ativas.length || input.some(v=>typeof v!=='string') || new Set(input).size!==ativas.length || input.some(v=>!ativas.includes(v))) throw new ValidationError('Ordem de fotos inválida')
 return input as string[]
}
export function validarEnvioFoto(autorizacao:unknown, bytes:Uint8Array) {
 if(autorizacao!=='true') throw new ValidationError('Declaração de autorização obrigatória')
 if(!bytes.length || bytes.length>10*1024*1024) throw new ValidationError('Arquivo inválido ou maior que 10 MB')
}
export function validarHabilitacoes(input:unknown):string[] {
 if(!input || typeof input!=='object' || Array.isArray(input) || Object.keys(input).some(k=>k!=='servicoIds')) throw new ValidationError('Habilitações inválidas')
 const ids=(input as {servicoIds?:unknown}).servicoIds
 if(!Array.isArray(ids) || ids.some(id=>typeof id!=='string'||!id) || new Set(ids).size!==ids.length) throw new ValidationError('Habilitações inválidas')
 return ids as string[]
}
