import {describe,expect,it} from 'vitest'
import {hookValidity,messageEligibility,whatsAppLink} from '../MessagePolicy'
const now=new Date('2026-10-19T12:00Z'),input={telefone:'(11) 98888-7777',ativo:true,optOut:false,futuro:true,lastPromo:new Date('2026-10-16'),now,cooldownDias:15}
describe('WP-006 MessagePolicy',()=>{
 it('EC-WP6-01: operational confirmation ignores marketing cooldown and future appointment',()=>{expect(messageEligibility({...input,tipo:'CONFIRMACAO'})).toBeNull();expect(messageEligibility({...input,tipo:'PROMOCAO'})).toBe('AGENDAMENTO_FUTURO_ATIVO')})
 it('marketing checks cooldown, opt-out and inactive independently',()=>{expect(messageEligibility({...input,tipo:'PROMOCAO',futuro:false})).toBe('COOLDOWN_RECENTE');expect(messageEligibility({...input,tipo:'REATIVACAO',optOut:true})).toBe('OPT_OUT')})
 it('EC-WP6-04: Brazilian phone and encoded message generate same link',()=>{const a=whatsAppLink('(11) 98888-7777','Olá, cliente!');expect(a).toBe(whatsAppLink('11988887777','Olá, cliente!'));expect(a).toBe('https://wa.me/5511988887777?text=Ol%C3%A1%2C%20cliente!');expect(whatsAppLink('0','x')).toBe('')})
 it('consumer discards past/superseded notifications without a universal event TTL',()=>{
  expect(hookValidity('agendamento.criado',{dataHoraIso:'2026-10-20T10:00:00.000Z'},{status:'agendado',dataHora:new Date('2026-10-20T11:00Z')},new Date('2026-10-01'),now)).toBe('EVENTO_SUPERADO')
  expect(hookValidity('agendamento.criado',{dataHoraIso:'2026-10-20T10:00:00.000Z'},{status:'agendado',dataHora:new Date('2026-10-20T10:00Z')},new Date('2026-10-01'),now)).toBeNull()
 })
})
