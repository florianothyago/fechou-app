import { expect, it } from 'vitest'
import { validarSecao } from '@/modules/identidade/application/configuracoes'
import { validarEscalaNoSalao } from '@/modules/identidade/application/escala'
import { validarAusencia } from '@/modules/identidade/application/ausencias'
it('aceita contatos válidos e recusa telefone/Instagram fora do contrato',()=>{
 expect(validarSecao('salao',{whatsapp:'11999999999',instagram:'@salao.teste'})).toMatchObject({whatsapp:'11999999999'})
 for(const input of [{whatsapp:'+55 11 99999-9999'},{whatsapp:'1'},{instagram:'salao'},{instagram:'@inválido'}]) expect(()=>validarSecao('salao',input)).toThrow()
})
it('escala própria deve caber no funcionamento de cada dia',()=>{
 const salao={horaAbertura:480,horaFechamento:1080},dias=[{diaSemana:1,abreMin:540,fechaMin:1020}]
 expect(()=>validarEscalaNoSalao(dias,[],salao)).not.toThrow()
 expect(()=>validarEscalaNoSalao(dias,[{diaSemana:1,abreMin:600,fechaMin:1080}],salao)).toThrow()
 expect(()=>validarEscalaNoSalao(dias,[{diaSemana:2,abreMin:480,fechaMin:1080}],salao)).toThrow()
})
it('ausências usam intervalo inclusivo com datas civis válidas',()=>{
 expect(validarAusencia({profissionalId:'p',tipo:'ferias',inicio:'2026-11-01',fim:'2026-11-10'})).toMatchObject({tipo:'ferias'})
 for(const x of [{profissionalId:'p',tipo:'outro',inicio:'2026-11-01',fim:'2026-11-10'},{profissionalId:'p',tipo:'folga',inicio:'2026-11-10',fim:'2026-11-01'},{profissionalId:'p',tipo:'folga',inicio:'2026-02-30',fim:'2026-03-01'}]) expect(()=>validarAusencia(x)).toThrow()
})
