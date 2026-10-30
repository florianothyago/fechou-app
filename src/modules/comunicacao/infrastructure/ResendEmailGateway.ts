import type { EmailGateway } from '../application/use-cases/EmailV3'
export class ResendEmailGateway implements EmailGateway{
 constructor(private readonly options:{apiKey:string;from:string;enabled?:boolean;fetcher?:typeof fetch}){}
 async send(input:{to:string;subject:string;text:string;key:string}){
  if(!this.options.enabled)return {ok:false,error:'ENVIO_EMAIL_DESABILITADO'}
  try{
   const r=await (this.options.fetcher??fetch)('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${this.options.apiKey}`,'Content-Type':'application/json','Idempotency-Key':input.key},body:JSON.stringify({from:this.options.from,to:[input.to],subject:input.subject,text:input.text})})
   if(!r.ok)return {ok:false,error:`RESEND_HTTP_${r.status}`}
   const data=await r.json() as {id?:unknown}
   return typeof data.id==='string'?{ok:true,id:data.id}:{ok:false,error:'RESEND_RESPOSTA_INVALIDA'}
  }catch{return {ok:false,error:'RESEND_RESULTADO_INCERTO'}}
 }
}
