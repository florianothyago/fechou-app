import { expect,it } from 'vitest'
import { evaluateEligibility } from '@/modules/comunicacao/application/use-cases/ComunicacaoUseCases'
import { hookValidity } from '@/modules/comunicacao/domain/MessagePolicy'
it('cooldown usa dias civis do salão na virada UTC',()=>{
 const snapshot={customer:{id:'c',salonId:'s',nome:'Ana',telefone:'11999999999',ativo:true,optOutComunicacao:false},salon:{id:'s',nome:'Salão',slug:'s',timeZone:'America/Sao_Paulo',cicloRetornoPadraoDias:7,cooldownPromoDias:15,webhookUrl:null,webhookSecret:null},appointments:[{dataHora:new Date('2026-09-01T10:00Z'),status:'finalizado'}],lastPromotionSentAt:new Date('2026-10-15T23:00Z')}
 expect(evaluateEligibility(snapshot,'REATIVACAO',new Date('2026-10-30T01:00Z'))).toBe('COOLDOWN_RECENTE')
})
it('lembrete compara horário civil do agendamento com instante real no fuso',()=>{
 expect(hookValidity('agendamento.lembrete',{}, {status:'agendado',dataHora:new Date('2026-10-30T00:30Z')},new Date('2026-10-30T02:00Z'),new Date('2026-10-30T02:30Z'),'America/Sao_Paulo')).toBeNull()
})
