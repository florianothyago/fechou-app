import type { EmailGateway } from '../application/use-cases/EmailV3'
export class EmailMemoria implements EmailGateway {
 readonly mensagens:{to:string;subject:string;text:string;key:string}[]=[]
 async send(input:{to:string;subject:string;text:string;key:string}){const old=this.mensagens.findIndex(m=>m.key===input.key);if(old>=0)return {ok:true,id:`memoria-${old}`};this.mensagens.push(input);return {ok:true,id:`memoria-${this.mensagens.length-1}`}}
}
