import { z } from 'zod'
import { ValidationError } from '@/shared/errors/domain-errors'
import { retention } from '../domain/RetentionPolicy'
export type ClienteResumoRaw={id:string;nome:string;telefone:string;aniversarioDia:number|null;aniversarioMes:number|null;visitas:Date[];faltasRecentes:number;totalGasto?:number;ultimoServico?:string|null;ultimoProfissional?:string|null}
export function projetarClienteLinha(r:ClienteResumoRaw,papel:string,hoje:Date,ciclo:number){
 const rule=retention({ativo:true,optOutComunicacao:false,telefone:r.telefone,datasVisitasFinalizadasUTC:r.visitas,temAgendamentoFuturoAtivo:false,dataUltimoDisparoPromoOuReativacaoUTC:null,hojeUTC:hoje,cicloDefaultSalaoDias:ciclo})
 const ultima=[...r.visitas].sort((a,b)=>b.getTime()-a.getTime())[0]
 const ritmo=!ultima?'novo':rule.diasSemVir!>=rule.cicloEsperadoDias?'passou':rule.diasSemVir!>=Math.max(0,rule.cicloEsperadoDias-7)?'perto':'em_dia'
 return {id:r.id,nome:r.nome,telefone:r.telefone,ultimaVisita:ultima?.toISOString().slice(0,10)??null,ultimoServico:r.ultimoServico??null,ultimoProfissional:r.ultimoProfissional??null,visitas:r.visitas.length,ritmo,cicloDias:rule.cicloEsperadoDias,faltasRecentes:r.faltasRecentes,aniversario:r.aniversarioDia&&r.aniversarioMes?{dia:r.aniversarioDia,mes:r.aniversarioMes}:null,...(papel==='gestor'?{totalGasto:r.totalGasto??0}:{})}
}
export function validarCuidado(input:unknown){
 if(!input||typeof input!=='object'||!('consentimento'in input))throw new ValidationError('Consentimento obrigatório','CONSENTIMENTO_OBRIGATORIO')
 const r=z.object({tipo:z.enum(['alergia','gestacao','quimica','sensibilidade','livre']),texto:z.string().trim().min(1).max(2000),consentimento:z.object({origem:z.enum(['balcao','link'])}).strict()}).strict().safeParse(input)
 if(!r.success)throw new ValidationError('Cuidado inválido')
 return {tipo:r.data.tipo,texto:r.data.texto,consentimentoOrigem:r.data.consentimento.origem}
}
export function validarPerfilCliente(input:unknown){
 const r=z.object({nome:z.string().trim().min(1).max(100).optional(),telefone:z.string().transform(x=>x.replace(/\D/g,'')).pipe(z.string().regex(/^\d{10,13}$/)).optional(),email:z.string().email().nullable().optional(),aniversario:z.object({dia:z.number().int().min(1).max(31),mes:z.number().int().min(1).max(12)}).nullable().optional(),optOutComunicacao:z.boolean().optional()}).strict().safeParse(input)
 if(!r.success)throw new ValidationError('Perfil inválido')
 const {aniversario,...data}=r.data
 if(aniversario&&new Date(Date.UTC(2024,aniversario.mes-1,aniversario.dia)).getUTCMonth()!==aniversario.mes-1)throw new ValidationError('Aniversário inválido')
 return {...data,...(aniversario!==undefined?{aniversarioDia:aniversario?.dia??null,aniversarioMes:aniversario?.mes??null}:{})}
}
