import { z } from 'zod'
import { ValidationError } from '@/shared/errors/domain-errors'
import { centavos } from './CaixaV3'
export function validarAluguel(input:unknown){
 const r=z.object({mes:z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),valor:z.number().finite().positive().refine(v=>Math.abs(v*100-centavos(v))<0.00001&&centavos(v)<=2147483647),forma:z.enum(['pix','dinheiro','debito','credito_vista','credito_parcelado'])}).strict().safeParse(input)
 if(!r.success)throw new ValidationError('Recebimento de aluguel inválido')
 return {mes:r.data.mes,valorCentavos:centavos(r.data.valor),forma:r.data.forma}
}
export function aluguelPagoNoMes(valor:number,lancamentos:readonly {valorCentavos:number}[]){return lancamentos.reduce((n,l)=>n+l.valorCentavos,0)>=valor}
