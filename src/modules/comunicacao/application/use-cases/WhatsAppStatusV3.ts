import { createHmac,timingSafeEqual } from 'node:crypto'
import { ValidationError } from '@/shared/errors/domain-errors'
export function pausaPorEco(ocorridoEm:Date,atual:Date|null,now:Date){
 if(!Number.isFinite(ocorridoEm.getTime())||ocorridoEm>now)throw new ValidationError('Instante do eco inválido')
 return new Date(Math.max(ocorridoEm.getTime()+12*3600000,atual?.getTime()??0))
}
export function verificarAssinaturaWhatsapp(input:{body:string;timestamp:string;signature:string;secret:string;now:Date}){
 if(!/^\d{10}$/.test(input.timestamp)||!/^sha256=[0-9a-f]{64}$/i.test(input.signature)||input.secret.length<32||Math.abs(input.now.getTime()-Number(input.timestamp)*1000)>300000)return false
 const actual=Buffer.from(input.signature.slice(7),'hex'),expected=createHmac('sha256',input.secret).update(input.timestamp+'.'+input.body).digest()
 return actual.length===expected.length&&timingSafeEqual(actual,expected)
}
export function transicaoStatus(atual:string,novo:string){
 const rank:Record<string,number>={PENDENTE:0,PROCESSANDO:0,PREPARADA_TESTE:0,FALHOU:0,ENVIADO:1,ENTREGUE:2,LIDO:3}
 if(novo==='FALHOU')return (rank[atual]??0)>=2?atual:'FALHOU'
 return (rank[novo]??-1)>(rank[atual]??0)?novo:atual
}
