import { ForbiddenError, ValidationError } from '@/shared/errors/domain-errors'

export interface ActiveIdentitySnapshot {
 userId: string
 salonId: string
 profissionalId: string | null
 professionalSalonId: string | null
 professionalActive: boolean | null
}

/** Structural actor contract keeps the domain independent of HTTP modules. */
export interface ActiveIdentityActor {
 userId: string
 salonId: string
 role: 'gestor' | 'profissional'
 profissionalId: string | null
}

/** Pure policy shared by current-session reads and transaction-owned adapters. */
export function assertActiveIdentity(ctx: ActiveIdentityActor, snapshot: ActiveIdentitySnapshot | null): void {
 if (!snapshot || snapshot.userId !== ctx.userId || snapshot.salonId !== ctx.salonId) {
  throw new ForbiddenError('Sessão sem identidade ativa neste salão')
 }

 const isProfessional = snapshot.profissionalId !== null
 if ((isProfessional ? 'profissional' : 'gestor') !== ctx.role || snapshot.profissionalId !== ctx.profissionalId) {
  throw new ForbiddenError('Sessão não corresponde ao papel ou vínculo atual do usuário')
 }

 if (isProfessional && (
  snapshot.professionalSalonId !== ctx.salonId ||
  snapshot.professionalActive !== true
 )) {
  throw new ForbiddenError('Profissional inativa, ausente ou vinculada a outro salão')
 }
}

export function validateSlug(slug:string){if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))throw new ValidationError('Slug invalido (use apenas letras minusculas, numeros e hifen)')}
export function validateHours(open:number,close:number){if(!Number.isInteger(open)||!Number.isInteger(close)||open<0||close>1440||close<=open)throw new ValidationError('Expediente deve usar minutos inteiros entre 0 e 1440, fechamento após abertura')}
export function validatePassword(password:unknown){if(typeof password!=='string'||password.length<6)throw new ValidationError('Senha deve ter pelo menos 6 caracteres')}
