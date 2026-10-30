import {expect,it,vi} from 'vitest'
import { prepararEmail,ProcessarEmail } from '@/modules/comunicacao/application/use-cases/EmailV3'
import { ResendEmailGateway } from '@/modules/comunicacao/infrastructure/ResendEmailGateway'
it('sem e-mail ou com descadastro promocional não chama provedor',async()=>{
 const send=vi.fn(),app=new ProcessarEmail({send})
 const base={id:'m',salonId:'s',clienteId:'c',email:null,nomeSalao:'Studio',texto:'Olá',tipo:'PROMOCAO',optOut:false,unsubscribeUrl:'https://example.com/u',key:'k'}
 expect(await app.execute(base)).toEqual({status:'BLOQUEADO_REGRA',motivo:'SEM_EMAIL'})
 expect(await app.execute({...base,email:'c@example.com',optOut:true})).toEqual({status:'BLOQUEADO_REGRA',motivo:'OPT_OUT'})
 expect(send).not.toHaveBeenCalled()
})
it('campanha inclui descadastro, mas confirmação transacional não exige link',()=>{
 expect(prepararEmail({texto:'Olá',tipo:'PROMOCAO',unsubscribeUrl:'https://example.com/u'})).toContain('https://example.com/u')
 expect(prepararEmail({texto:'Olá',tipo:'CONFIRMACAO',unsubscribeUrl:null})).toBe('Olá')
 expect(()=>prepararEmail({texto:'Olá',tipo:'PROMOCAO',unsubscribeUrl:null})).toThrow()
})
it('adaptador Resend permanece desligado sem autorização explícita',async()=>{
 const fetcher=vi.fn(),gateway=new ResendEmailGateway({apiKey:'test',from:'Teste <a@example.com>',fetcher,enabled:false})
 expect(await gateway.send({to:'c@example.com',subject:'Teste',text:'Olá',key:'1'})).toMatchObject({ok:false})
 expect(fetcher).not.toHaveBeenCalled()
})
it('webhook verifica assinatura no corpo bruto e não aceita adulteração',async()=>{
 const {Webhook}=await import('svix')
 const {verificarWebhookEmail}=await import('@/modules/comunicacao/infrastructure/ResendWebhook')
 const secret='whsec_'+Buffer.from('um-segredo-de-teste-para-webhook').toString('base64'),payload=JSON.stringify({type:'email.delivered',data:{email_id:'provider-1'}}),id='msg_123',timestamp=new Date()
 const signature=new Webhook(secret).sign(id,timestamp,payload)
 const headers={'svix-id':id,'svix-timestamp':String(Math.floor(timestamp.getTime()/1000)),'svix-signature':signature}
 expect(verificarWebhookEmail(payload,headers,secret)).toMatchObject({eventId:id,provedorId:'provider-1',tipo:'email.delivered'})
 expect(()=>verificarWebhookEmail(payload+' ',headers,secret)).toThrow()
})
it('estado de entrega não regride nem repete efeito',async()=>{
 const {transicaoEmail}=await import('@/modules/comunicacao/application/use-cases/EmailV3')
 expect(transicaoEmail('ENVIADO','email.delivered')).toBe('ENTREGUE')
 expect(transicaoEmail('ENTREGUE','email.bounced')).toBeNull()
 expect(transicaoEmail('FALHOU','email.delivered')).toBeNull()
})
it('descadastro é assinado, isolado por salão e não altera opt-out do WhatsApp',async()=>{
 const updateMany=vi.fn(async()=>({count:1}))
 vi.resetModules();vi.stubEnv('JWT_SECRET','segredo-de-teste-com-mais-de-32-caracteres')
 vi.doMock('@/lib/db',()=>({db:{cliente:{updateMany}}}))
 try{const {tokenDescadastro,descadastrarEmail}=await import('@/modules/comunicacao/infrastructure/EmailDescadastro');const token=await tokenDescadastro('s','c');await expect(descadastrarEmail(token+'x')).rejects.toMatchObject({statusCode:401});expect(updateMany).not.toHaveBeenCalled();expect(await descadastrarEmail(token)).toEqual({ok:true});expect(updateMany).toHaveBeenCalledWith({where:{id:'c',salonId:'s'},data:{optOutEmail:true}})}finally{vi.doUnmock('@/lib/db');vi.unstubAllEnvs();vi.resetModules()}
})
it('outbox entrega uma intenção e não permite ao mesmo worker finalizar outra vez',async()=>{
 const {EmailOutbox}=await import('@/modules/comunicacao/application/use-cases/EmailV3')
 const {EmailMemoria}=await import('@/modules/comunicacao/infrastructure/EmailMemoria')
 let pendente=true;const gateway=new EmailMemoria()
 const m={id:'m',salonId:'s',clienteId:'c',email:'a@example.com',nomeSalao:'Studio',texto:'Confirmação',tipo:'CONFIRMACAO',optOut:false,key:'k',owner:'worker',unsubscribeUrl:null,motivoBloqueio:null}
 const repo={claim:async()=>{if(!pendente)return null;pendente=false;return m},finalizar:async()=>true}
 const worker=new EmailOutbox(repo,gateway)
 expect(await worker.processar('s','worker')).toEqual({processada:true,status:'ENVIADO'})
 expect(await worker.processar('s','worker')).toEqual({processada:false})
 expect(gateway.mensagens).toHaveLength(1)
})
it('webhook repetido não aplica transição nem emite evento novamente',async()=>{
 const {vi}=await import('vitest');vi.resetModules()
 let recebido=false;const update=vi.fn(async()=>({})),append=vi.fn(async()=>{})
 const tx={webhookEmailEvento:{findUnique:async()=>recebido?{id:'e'}:null,create:async()=>{recebido=true}},mensagemDisparo:{findMany:async()=>[{id:'m',salonId:'s',status:'ENVIADO'}],update}}
 vi.doMock('@/lib/db',()=>({db:{}}));vi.doMock('@/shared/serializable-retry/with-serializable-tx',()=>({withSerializableTx:async(_db:unknown,fn:(x:typeof tx)=>unknown)=>fn(tx)}));vi.doMock('@/shared/events/transactional-outbox',()=>({appendEvents:append}))
 try{const {registrarStatusEmail}=await import('@/modules/comunicacao/infrastructure/EmailStatusRepository');const event={eventId:'e',provedorId:'prov',tipo:'email.delivered'};expect(await registrarStatusEmail(event)).toEqual({ok:true,replay:false});expect(await registrarStatusEmail(event)).toEqual({ok:true,replay:true});expect(update).toHaveBeenCalledOnce();expect(append).toHaveBeenCalledOnce()}finally{vi.doUnmock('@/lib/db');vi.doUnmock('@/shared/serializable-retry/with-serializable-tx');vi.doUnmock('@/shared/events/transactional-outbox');vi.resetModules()}
})
it('descadastro de marketing não bloqueia recibo transacional',async()=>{
 const {evaluateEligibility}=await import('@/modules/comunicacao/application/use-cases/ComunicacaoUseCases')
 const snapshot={customer:{id:'c',salonId:'s',nome:'Ana',telefone:'',email:'ana@example.com',ativo:true,optOutComunicacao:true,optOutEmail:true},salon:{id:'s',nome:'Studio',slug:'s',cicloRetornoPadraoDias:60,cooldownPromoDias:15,webhookUrl:null,webhookSecret:null},appointments:[],lastPromotionSentAt:null}
 expect(evaluateEligibility(snapshot,'RECIBO',new Date(),'EMAIL')).toBeNull()
 expect(evaluateEligibility(snapshot,'PROMOCAO',new Date(),'EMAIL')).toBe('OPT_OUT')
})
