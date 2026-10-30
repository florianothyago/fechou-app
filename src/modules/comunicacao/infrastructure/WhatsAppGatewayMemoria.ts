import type { MessagingGateway } from '../application/ports/IComunicacaoRepository'
/** Simula entrega no processo; não conecta ao provedor nem informa envio real. */
export class WhatsAppGatewayMemoria implements MessagingGateway {
 readonly entregas:Array<{key:string;payload:Record<string,unknown>}> = []
 async send(input:{url:string;secret:string|null;key:string;payload:Record<string,unknown>}){
  if(!this.entregas.some(x=>x.key===input.key)){this.entregas.push({key:input.key,payload:input.payload});if(this.entregas.length>100)this.entregas.shift()}
  return {ok:true,simulated:true}
 }
}
