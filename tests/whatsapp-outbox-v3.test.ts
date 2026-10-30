import {expect,it} from 'vitest'
import { prepararEntregaWhatsApp } from '@/modules/comunicacao/application/use-cases/WhatsAppOutboxV3'
const base={mensagemId:'m',salonId:'s',tipo:'CONFIRMACAO',telefone:'5511999999999',texto:'Olá Ana',ultimaEntrada:new Date('2026-10-30T10:00:00Z'),modelo:null,variaveis:{cliente:'Ana'},now:new Date('2026-10-31T09:59:59Z')}
it('janela de 24h permite texto livre e fora exige modelo aprovado',()=>{
 expect(prepararEntregaWhatsApp(base)).toMatchObject({canal:'WHATSAPP_API',categoria:'utility',modelo:null,texto:'Olá Ana',destino:{telefoneE164:'5511999999999'}})
 expect(()=>prepararEntregaWhatsApp({...base,now:new Date('2026-10-31T10:00:00Z')})).toThrowError(expect.objectContaining({code:'MODELO_META_NAO_APROVADO'}))
 expect(prepararEntregaWhatsApp({...base,ultimaEntrada:null,modelo:{nome:'confirmacao',idioma:'pt_BR',variaveis:['cliente'],aprovado:true}})).toMatchObject({modelo:{nome:'confirmacao',idioma:'pt_BR',variaveis:['Ana']}})
})
it('rejeita modelo não aprovado ou variável indisponível',()=>{
 expect(()=>prepararEntregaWhatsApp({...base,ultimaEntrada:null,modelo:{nome:'confirmacao',idioma:'pt_BR',variaveis:['cliente'],aprovado:false}})).toThrow()
 expect(()=>prepararEntregaWhatsApp({...base,ultimaEntrada:null,modelo:{nome:'confirmacao',idioma:'pt_BR',variaveis:['servico'],aprovado:true}})).toThrow()
})
it('valida cadastro de modelo Meta por tipo sem variáveis desconhecidas',async()=>{
 const {validarModeloMeta}=await import('@/modules/comunicacao/application/use-cases/WhatsAppOutboxV3')
 expect(validarModeloMeta({tipoMensagem:'CONFIRMACAO',nome:'confirmacao_1',idioma:'pt_BR',variaveis:['cliente','data'],aprovado:true})).toMatchObject({aprovado:true})
 expect(()=>validarModeloMeta({tipoMensagem:'CONFIRMACAO',nome:'confirmacao_1',idioma:'pt_BR',variaveis:['senha'],aprovado:true})).toThrow()
})
it('worker usa wa.me sem integração e nunca registra simulação como envio real',async()=>{
 const {claimMessageOnTx,buildMessageCompletion}=await import('@/modules/comunicacao/application/use-cases/ComunicacaoUseCases')
 const {WhatsAppGatewayMemoria}=await import('@/modules/comunicacao/infrastructure/WhatsAppGatewayMemoria')
 const {vi}=await import('vitest'),now=new Date('2026-10-30T12:00Z')
 const message={id:'m',salonId:'s',clienteId:'c',tipo:'CONFIRMACAO',telefoneDestino:'5511999999999',conteudo:'Olá',agendamentoId:null,chaveIdempotencia:'k'}
 const snapshot={customer:{id:'c',salonId:'s',nome:'Ana',telefone:'11999999999',ativo:true,optOutComunicacao:false},salon:{id:'s',nome:'Studio',slug:'s',cicloRetornoPadraoDias:60,cooldownPromoDias:15,webhookUrl:'https://n8n.example',webhookSecret:null},appointments:[],lastPromotionSentAt:null}
 const manual=vi.fn(),tx={nextDueMessageForUpdate:async()=>message,lockCustomer:async()=>{},eligibility:async()=>snapshot,contextoWhatsApp:async()=>({ativa:false,ultimaEntrada:null,modelo:null}),useWhatsAppLink:manual} as unknown as import('@/modules/comunicacao/application/ports/ComunicacaoTx').ComunicacaoTx
 expect(await claimMessageOnTx(tx,'worker',now)).toEqual({skip:true});expect(manual).toHaveBeenCalledWith('m')
 const gateway=new WhatsAppGatewayMemoria(),result=await gateway.send({url:'',secret:null,key:'k',payload:{mensagemId:'m'}})
 expect(result).toEqual({ok:true,simulated:true});expect(buildMessageCompletion({...message,attempts:1} as never,result,now)).toMatchObject({status:'PREPARADA_TESTE',enviadoEm:null,nextAttemptAt:null})
})
it('worker anexa o contrato renderizado e bloqueia modelo ausente fora da janela',async()=>{
 const {claimMessageOnTx}=await import('@/modules/comunicacao/application/use-cases/ComunicacaoUseCases')
 const {vi}=await import('vitest'),now=new Date('2026-10-30T12:00Z'),blocked=vi.fn(),meta=vi.fn()
 const message={id:'m',salonId:'s',clienteId:'c',tipo:'CONFIRMACAO',telefoneDestino:'5511999999999',conteudo:'Olá',agendamentoId:null,chaveIdempotencia:'k',variaveis:{cliente:'Ana'}}
 const snapshot={customer:{id:'c',salonId:'s',nome:'Ana',telefone:'11999999999',ativo:true,optOutComunicacao:false},salon:{id:'s',nome:'Studio',slug:'s',cicloRetornoPadraoDias:60,cooldownPromoDias:15,webhookUrl:'https://local.invalid',webhookSecret:null},appointments:[],lastPromotionSentAt:null}
 let ultima:Date|null=new Date('2026-10-30T11:00Z')
 const tx={nextDueMessageForUpdate:async()=>message,lockCustomer:async()=>{},eligibility:async()=>snapshot,contextoWhatsApp:async()=>({ativa:true,ultimaEntrada:ultima,modelo:null}),gravarMetadadosWhatsApp:meta,blockMessage:blocked,acquireMessage:async()=>message} as unknown as import('@/modules/comunicacao/application/ports/ComunicacaoTx').ComunicacaoTx
 expect(await claimMessageOnTx(tx,'w',now)).toMatchObject({entrega:{mensagemId:'m',canal:'WHATSAPP_API',categoria:'utility',modelo:null,destino:{telefoneE164:'5511999999999'}}})
 expect(meta).toHaveBeenCalledOnce();ultima=null
 expect(await claimMessageOnTx(tx,'w',now)).toEqual({skip:true});expect(blocked).toHaveBeenCalledWith('m','MODELO_META_NAO_APROVADO')
})
it('uso é contado uma vez por conclusão real e nunca por simulação',async()=>{
 const {PrismaComunicacaoTx}=await import('@/modules/comunicacao/infrastructure/PrismaComunicacaoTx')
 const {vi}=await import('vitest'),now=new Date('2026-11-01T01:00Z'),upsert=vi.fn(),updateMany=vi.fn().mockResolvedValueOnce({count:1}).mockResolvedValueOnce({count:1}).mockResolvedValueOnce({count:0}).mockResolvedValueOnce({count:1})
 const tx={mensagemDisparo:{updateMany,findFirstOrThrow:async()=>({categoriaMeta:'utility'})},salon:{findUniqueOrThrow:async()=>({timeZone:'America/Sao_Paulo'})},usoMensagemMensal:{upsert}} as never
 const repo=new PrismaComunicacaoTx(tx,'s'),lease={id:'m',owner:'w',now}
 await repo.finishMessage(lease,{status:'ENVIADO',erroDetalhe:null,resultadoIncerto:false,enviadoEm:now,nextAttemptAt:null})
 await repo.finishMessage(lease,{status:'ENVIADO',erroDetalhe:null,resultadoIncerto:false,enviadoEm:now,nextAttemptAt:null})
 await repo.finishMessage(lease,{status:'PREPARADA_TESTE',erroDetalhe:null,resultadoIncerto:false,enviadoEm:null,nextAttemptAt:null})
 expect(upsert).toHaveBeenCalledOnce();expect(upsert).toHaveBeenCalledWith(expect.objectContaining({where:{salonId_mes_categoria:{salonId:'s',mes:'2026-10',categoria:'utility'}}}))
})
