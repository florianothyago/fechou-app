export interface IdentityUser {
 id: string
 salonId: string
 nome: string
 papel: string
 profissionalId: string | null
 email: string
 senha: string
 sessoesValidasDesde?: Date | null
}
export interface IdentityProfessional {
 id: string
 salonId: string
 nome: string
 ativo: boolean
 tipoVinculo: string
 geraFinanceiro: boolean
 aluguelMensal: number
}
export interface SalonSummary { whatsapp?:string|null; id: string; nome: string; slug: string }
export type SalonResult = SalonSummary | null
export type UserByEmailResult = (IdentityUser & { profissional: IdentityProfessional | null }) | null
export interface RegisterResult { salao: SalonSummary; usuario: IdentityUser }
export type InviteTargetResult = IdentityProfessional & { salon: SalonSummary }
export type AcceptResult = IdentityUser
export type IdentityRole = 'gestor' | 'profissional' | 'recepcionista'
export interface MeResult {
 id: string; salonId: string; nome: string; email: string; papel: IdentityRole; profissionalId: string | null
 profissional: IdentityProfessional | null
 salao: { nome: string; slug: string } | null
}
export interface ConfigResult {
 id: string; nome: string; slug: string; tema: string; horaAbertura: number; horaFechamento: number
 cicloRetornoPadraoDias?: number; cooldownPromoDias?: number; reativacaoAuto?: boolean
 webhookUrl?: string | null; webhookConfigurado?: boolean
}
export interface OnboardingResult { completo: boolean; profissionais: number; servicos: number; reguas: number; pendencias: Array<{code:'ACTIVE_PROFESSIONAL'|'ACTIVE_SERVICE'|'SERVICE_PROFESSIONAL'|'APPLICABLE_COMMISSION_RULE'|'BUSINESS_HOURS'|'TIME_ZONE'|'SCHEDULE'; entityId?:string; entityName?:string; action:'professionals'|'services'|'rules'|'configuration'}> }
