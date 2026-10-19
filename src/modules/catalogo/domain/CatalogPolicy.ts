import {ValidationError} from '@/shared/errors/domain-errors'
export function validRule(a:unknown,b:unknown,c:unknown){
 const values=[a,b,c].map(Number)
 if(values.some(v=>!Number.isFinite(v)||v<0||v>100)||Math.abs(values.reduce((sum,v)=>sum+v,0)-100)>0.0100000001)throw new ValidationError('A soma dos percentuais deve ser 100%')
}
export function validCatalogInput(input:Record<string,any>){
 for(const key of ['preco','precoBase','aluguelMensal','valorFixo'])if(input[key]!==undefined&&(!Number.isFinite(Number(input[key]))||Number(input[key])<0))throw new ValidationError('Valor monetário deve ser não negativo')
 if(input.duracaoMinutos!==undefined&&(!Number.isInteger(Number(input.duracaoMinutos))||Number(input.duracaoMinutos)<0||Number(input.duracaoMinutos)>1440))throw new ValidationError('Duração inválida')
 if(input.modoComissao!==undefined&&!['herda','proprio','fixo'].includes(input.modoComissao))throw new ValidationError('Modo de comissão inválido')
 if(input.modoComissao==='fixo'&&input.preco!==undefined&&Number(input.valorFixo??0)>Number(input.preco))throw new ValidationError('Valor fixo excede preço')
}
