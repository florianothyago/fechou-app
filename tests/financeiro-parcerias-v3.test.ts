import {expect,it} from 'vitest'
import {dividirParcerias,janelaParcerias} from '@/modules/financeiro/application/queries/parcerias-v3'
it('divide receitas por parceria descontando gorjeta e estornos',()=>{
 const p=[{id:'a',servicos:100,gorjeta:10,total:110,sublocada:false},{id:'b',servicos:80,gorjeta:0,total:80,sublocada:true}]
 const l=[{agendamentoId:'a',valor:-50,tipoMovimento:'comissao_profissional',original:null},{agendamentoId:'a',valor:-55,tipoMovimento:'estorno',original:'receita'},{agendamentoId:'a',valor:25,tipoMovimento:'estorno',original:'comissao_profissional'}]
 expect(dividirParcerias(p,l)).toEqual({faturamento:130,salao:30,comissionadas:20,sublocadas:80})
})
it('define dias, semanas e meses civis sem aceitar outros períodos',()=>{
 expect(janelaParcerias('dia','2026-11-03')).toEqual({de:'2026-11-03',ate:'2026-11-03'})
 expect(janelaParcerias('semana','2026-11-01')).toEqual({de:'2026-10-26',ate:'2026-11-01'})
 expect(janelaParcerias('mes','2026-11-03')).toEqual({de:'2026-11-01',ate:'2026-11-30'})
 expect(()=>janelaParcerias('ano','2026-11-03')).toThrow()
})
