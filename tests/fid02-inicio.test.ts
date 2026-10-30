import { expect, it } from 'vitest'
import { montarHoje, type BalcaoDados } from '@/modules/agenda/application/queries/balcao'
const hoje='2026-10-30'
const rows=[0,1].map(i=>({id:`a${i}`,profissionalId:'p',clienteId:`c${i}`,servicoId:'s',dataHora:new Date(`2026-10-${30+i}T14:00:00Z`),status:'agendado',chegadaEm:null,iniciadoEm:null,duracaoMinutos:30,cliente:{id:`c${i}`,nome:'Ana'},profissional:{id:'p',nome:'Pro'},servico:{id:'s',nome:'Corte',duracaoMinutos:30},adicionais:[],confirmadoEm:i?new Date():null}))
const data={salon:{id:'s',timeZone:'America/Sao_Paulo',horaAbertura:480,horaFechamento:1080},profissionais:[{id:'p',nome:'Pro'}],horarios:[],feriados:[],agendamentos:rows,faltas:{},cuidadosAtivos:{c0:true},cuidadosTextos:{c0:'Látex'},primeiraVisita:{a0:true,a1:false}} satisfies BalcaoDados
it('confirmação é explícita e cuidado aparece apenas para gestora/recepcionista',()=>{
 const g=montarHoje(data,hoje,new Date('2026-10-30T12:00Z'),'gestor')
 expect(g.proximas[0]).toMatchObject({confirmacao:'pendente',cliente:{cuidado:'Látex'}})
 expect(g.resumoHoje).toMatchObject({semConfirmar:1,primeiraVisita:1,comCuidado:[{clienteNome:'Ana',texto:'Látex'}]})
 const p=montarHoje(data,hoje,new Date('2026-10-30T12:00Z'),'profissional')
 expect(p.proximas[0].cliente).not.toHaveProperty('cuidado')
 expect(p.resumoHoje).not.toHaveProperty('comCuidado')
 expect(g.amanha).toMatchObject({semConfirmar:0,primeiraVisita:0,ocupacaoPct:5})
})
