import {createHmac} from 'node:crypto'
import {lookup} from 'node:dns/promises'
import {isIP} from 'node:net'
import {request as httpsRequest} from 'node:https'
import {request as httpRequest} from 'node:http'
import type {GatewayResult,MessagingGateway} from '../application/ports/IComunicacaoRepository'
function publicIP(address:string){
 if(isIP(address)===6)return /^[23][0-9a-f]{3}:/i.test(address)&&!/^2001:(?:0?2|0?10|0?db8):/i.test(address)&&!/^2002:/i.test(address)&&!/^3fff:/i.test(address)
 const [a,b]=address.split('.').map(Number)
 const c=Number(address.split('.')[2])
 return isIP(address)===4&&a>0&&a<224&&a!==10&&a!==127&&!(a===100&&b>=64&&b<=127)&&!(a===169&&b===254)&&!(a===172&&b>=16&&b<=31)&&!(a===192&&(b===168||b===0||b===2))&&!(a===198&&((b===18||b===19)||(b===51&&c===100)))&&!(a===203&&b===0&&c===113)
}
export class HttpWebhookMessagingGateway implements MessagingGateway{
 constructor(private readonly options:{enabled?:boolean;allowLoopback?:boolean;timeoutMs?:number}={}){}
 async send(input:{url:string;secret:string|null;key:string;payload:Record<string,unknown>}):Promise<GatewayResult>{
  if(!(this.options.enabled??process.env.FECHOU_WEBHOOK_DELIVERY_ENABLED==='true'))return {ok:false,error:'ENTREGA_EXTERNA_DESABILITADA'}
  try{
   const url=new URL(input.url),local=this.options.allowLoopback&&url.hostname==='127.0.0.1'&&url.protocol==='http:'
   if(url.username||url.password||url.hash)return {ok:false,error:'WEBHOOK_URL_INVALIDA'}
   if(url.protocol!=='https:'&&!local)return {ok:false,error:'WEBHOOK_REQUER_HTTPS'}
   const hostname=url.hostname.replace(/^\[|\]$/g,''),timeout=Math.min(5000,Math.max(1,this.options.timeoutMs??5000)),started=Date.now()
   let dnsTimer:ReturnType<typeof setTimeout>|undefined
   const addresses=isIP(hostname)?[{address:hostname,family:isIP(hostname)}]:await Promise.race([
    lookup(hostname,{all:true,verbatim:true}),
    new Promise<never>((_,reject)=>{dnsTimer=setTimeout(()=>reject(new Error('DNS_TIMEOUT')),timeout)})
   ]).finally(()=>{if(dnsTimer)clearTimeout(dnsTimer)})
   if(!addresses.length||(!local&&addresses.some(entry=>!publicIP(entry.address))))return {ok:false,error:'WEBHOOK_DESTINO_PRIVADO_BLOQUEADO'}
   // Pin the checked address for the connection, preserving host/SNI. No redirects or DNS rebinding.
   const target=addresses[0],remaining=timeout-(Date.now()-started)
   if(remaining<=0)return {ok:false,error:'WEBHOOK_DNS_TIMEOUT'}
   const body=JSON.stringify(input.payload),signature=input.secret?createHmac('sha256',input.secret).update(body).digest('hex'):''
   return await new Promise<GatewayResult>(resolve=>{
    let finished=false
    const finish=(value:GatewayResult)=>{if(!finished){finished=true;clearTimeout(timer);resolve(value)}}
    const req=(local?httpRequest:httpsRequest)(url,{method:'POST',lookup:((_host:any,options:any,callback:any)=>options.all?callback(null,[target]):callback(null,target.address,target.family)) as any,headers:{'content-type':'application/json','content-length':Buffer.byteLength(body),'idempotency-key':input.key,...(signature?{'x-fechou-signature':`sha256=${signature}`}:{})}},response=>{
      response.resume();finish(response.statusCode&&response.statusCode>=200&&response.statusCode<300?{ok:true}:{ok:false,error:`HTTP_${response.statusCode}`})
    })
    const timer=setTimeout(()=>{finish({ok:false,error:'RESULTADO_INCERTO_TIMEOUT',uncertain:true});req.destroy()},remaining)
    req.once('error',()=>finish({ok:false,error:'RESULTADO_INCERTO_REDE',uncertain:true}));req.end(body)
   })
  }catch(error){return {ok:false,error:error instanceof Error&&error.message==='DNS_TIMEOUT'?'WEBHOOK_DNS_TIMEOUT':'WEBHOOK_URL_OU_DNS_INVALIDO'}}
 }
}
