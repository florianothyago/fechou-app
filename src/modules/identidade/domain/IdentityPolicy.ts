import { ValidationError } from '@/shared/errors/domain-errors'
export function validateSlug(slug:string){if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))throw new ValidationError('Slug invalido (use apenas letras minusculas, numeros e hifen)')}
export function validateHours(open:number,close:number){if(!Number.isInteger(open)||!Number.isInteger(close)||open<0||close>1440||close<=open)throw new ValidationError('Expediente deve usar minutos inteiros entre 0 e 1440, fechamento após abertura')}
export function validatePassword(password:unknown){if(typeof password!=='string'||password.length<6)throw new ValidationError('Senha deve ter pelo menos 6 caracteres')}
