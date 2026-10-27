import { DomainError } from '@/shared/errors/domain-errors'
export function asDTO(data:{erro:string}, options:{status:400|401|403|404|409|422|429|500}):never
export function asDTO<T>(data:T, options?:{status:number}):T
export function asDTO<T>(data:T, options?:{status:number}):T {
  if((options?.status??200)>=400) throw new DomainError((data as {erro?:string}).erro??'Erro', 'AGENDA_ERROR', options!.status)
  return data
}
