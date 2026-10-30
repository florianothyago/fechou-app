import { z } from 'zod'
import { toCivilDate } from '@/shared/civil-time'
import { ValidationError } from '@/shared/errors/domain-errors'
const schema=z.object({profissionalId:z.string().min(1),tipo:z.enum(['folga','ferias']),inicio:z.string(),fim:z.string()}).strict()
export function validarAusencia(input:unknown){
 const parsed=schema.safeParse(input)
 if(!parsed.success) throw new ValidationError('Ausência inválida')
 try{toCivilDate(parsed.data.inicio);toCivilDate(parsed.data.fim)}catch{throw new ValidationError('Data inválida')}
 if(parsed.data.fim<parsed.data.inicio) throw new ValidationError('Fim anterior ao início')
 return parsed.data
}
