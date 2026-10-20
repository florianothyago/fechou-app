import { describe, expect, it } from 'vitest'
import { calcularItemComissao, fecharAtendimento, type ItemComanda, type RegraComissao } from '@/modules/financeiro'
import { applyTipAndAssistant } from '@/modules/financeiro/domain/FinancialPolicy'
const rule:RegraComissao={id:'rule',nome:'Padrão',percentualA:30,percentualB:20,percentualC:50}
const item=(supplier:string|null=null,value=200):Extract<ItemComanda,{tipo:'principal'}>=>({tipo:'principal',servico:{id:'s',nome:'Corte',precoBase:value,duracaoMinutos:60,reguas:[rule]},reguaAplicada:rule,executanteId:'executor',fornecedorId:supplier,valorFinal:value})
describe('WP-002 canonical gross commission engine',()=>{
  it.each([null,'executor','partner'])('allocates supplier %s preserving gross total',supplier=>{
    const c=calcularItemComissao(item(supplier))
    expect(c.beneficiarios.reduce((sum,b)=>sum+b.valor,0)).toBe(200)
    const result=fecharAtendimento([item(supplier)])
    expect(result.totalSalao).toBe(supplier===null?100:60)
    expect(result.totalProfissionais.executor).toBe(supplier==='executor'?140:100)
    expect(result.totalProfissionais.partner??0).toBe(supplier==='partner'?40:0)
  })
  it('tip goes only to executor after assistant deduction',()=>{
    expect(applyTipAndAssistant({executor:100,partner:40},'executor',30,'assistant',15)).toEqual({executor:115,partner:40,assistant:15})
  })
  it.each(['fixo','herda','proprio'] as const)('additional %s uses full gross and preserves total',mode=>{
    const c=calcularItemComissao({tipo:'adicional',adicional:{id:'e',nome:'Extra',preco:40,duracaoMinutos:30,modoComissao:mode,valorFixo:10,reguas:[rule]},reguaPrincipal:rule,reguaPropria:rule,executanteId:'executor',fornecedorId:null})
    expect(c.valorItem).toBe(40);expect(c.beneficiarios.reduce((sum,b)=>sum+b.valor,0)).toBe(40)
    expect(c.beneficiarios.find(b=>b.tipo==='execucao')?.valor).toBe(mode==='fixo'?10:20)
  })
  it('fractional splits conserve cents and do not deduct provider/card fees from commission base',()=>{
    const i=item('partner',0.01);i.reguaAplicada={...rule,percentualA:33.33,percentualB:33.33,percentualC:33.34}
    expect(calcularItemComissao(i).beneficiarios.reduce((sum,b)=>sum+b.valor,0)).toBe(0.01)
    expect(fecharAtendimento([item('partner',200)]).totalProfissionais.executor).toBe(100)
  })
  it('assistant cannot take more than executor commission or take tip',()=>{
    expect(()=>applyTipAndAssistant({executor:10},'executor',30,'assistant',15)).toThrow()
  })
})
