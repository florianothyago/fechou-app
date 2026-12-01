import { expect,it } from 'vitest'
import { validarCampanha,renderModelo,validarModelos } from '@/modules/comunicacao/application/use-cases/MensagensV3'
it('modelos só aceitam variáveis suportadas e renderizam prévia sem dados ocultos',()=>{
 expect(renderModelo('Olá {{cliente}}, {{salao}}!',{cliente:'Ana',salao:'Studio'})).toBe('Olá Ana, Studio!')
 expect(()=>validarModelos([{tipo:'ANIVERSARIO',canal:'WHATSAPP',ativo:true,texto:'{{senha}}'}])).toThrow()
 expect(validarModelos([{tipo:'ANIVERSARIO',canal:'WHATSAPP',ativo:true,texto:'Olá {{cliente}}'}])).toHaveLength(1)
})
it('público por serviço exige serviço e campanha aceita apenas canais preparados',()=>{
 expect(()=>validarCampanha({publico:'servico',texto:'Olá',canal:'WHATSAPP_LINK'})).toThrow()
 expect(validarCampanha({publico:'todas',texto:'Olá',canal:'WHATSAPP_LINK'})).toMatchObject({publico:'todas',canal:'WHATSAPP_LINK'})
})
it('abertura repete sem alterar horário e nunca afirma envio',async()=>{
 const {MensagensV3}=await import('@/modules/comunicacao/application/use-cases/MensagensV3')
 const {vi}=await import('vitest')
 const m={id:'m',clienteId:'c',tipo:'CONFIRMACAO',canal:'WHATSAPP_LINK',status:'PENDENTE',conteudo:'Olá',waMeUrl:'',agendamentoId:null,createdAt:new Date(),abertaEm:null,enviadoEm:null,motivoStatus:null,cliente:{id:'c',nome:'Ana',telefone:'11999999999'}}
 const candidate={customer:{id:'c',salonId:'s',nome:'Ana',telefone:'11999999999',ativo:true,optOutComunicacao:false},salon:{id:'s',nome:'Salão',slug:'s',cicloRetornoPadraoDias:60,cooldownPromoDias:15,webhookUrl:null,webhookSecret:null},appointments:[],lastPromotionSentAt:null,email:null,aniversarioDia:null,aniversarioMes:null}
 const marcar=vi.fn(async(_id:string,status:string)=>{m.status=status})
 const tx={mensagem:async()=>m,candidate:async()=>candidate,modelos:async()=>[],validarOperacional:async()=>null,marcar} as unknown as import('@/modules/comunicacao/application/use-cases/MensagensV3').MensagensTx
 const app=new MensagensV3({run:async(_salon,_ctx,fn)=>fn(tx)})
 const ctx={salonId:'s',userId:'u',role:'recepcionista' as const,profissionalId:null}
 expect(await app.aberta(ctx,'m')).toEqual({status:'ABERTA_WHATSAPP'})
 expect(await app.aberta(ctx,'m')).toEqual({status:'ABERTA_WHATSAPP'})
 expect(marcar).toHaveBeenCalledOnce()
 expect(m.enviadoEm).toBeNull()
})
it('prévia e campanha contam somente elegíveis e repetição preserva intenção',async()=>{
 const {MensagensV3}=await import('@/modules/comunicacao/application/use-cases/MensagensV3')
 const base={salon:{id:'s',nome:'Studio',slug:'s',timeZone:'America/Sao_Paulo',cicloRetornoPadraoDias:60,cooldownPromoDias:15,webhookUrl:null,webhookSecret:null},appointments:[],lastPromotionSentAt:null,email:null,aniversarioDia:null,aniversarioMes:null}
 const candidate=(id:string,optOut=false)=>({...base,customer:{id,salonId:'s',nome:id,telefone:'11999999999',ativo:true,optOutComunicacao:optOut}})
 let saved:{campanhaId:string;enfileiradas:number}|null=null
 const messages:string[]=[]
 const tx={salon:async()=>({timeZone:'America/Sao_Paulo',nome:'Studio',aniversarioAtivo:true,aniversarioTexto:null}),candidatas:async()=>[candidate('Ana'),candidate('Bia',true)],campanhaPorChave:async()=>saved,campanha:async()=>({id:'camp'}),mensagemCriar:async(m:{clienteId:string})=>{messages.push(m.clienteId);saved={campanhaId:'camp',enfileiradas:messages.length};return {id:m.clienteId,criada:true}}} as unknown as import('@/modules/comunicacao/application/use-cases/MensagensV3').MensagensTx
 const app=new MensagensV3({run:async(_s,_c,fn)=>fn(tx)},()=>new Date('2026-10-30T12:00Z'))
 const ctx={salonId:'s',userId:'u',role:'gestor' as const,profissionalId:null},input={publico:'todas',texto:'Olá {{cliente}}',canal:'WHATSAPP_LINK'}
 expect(await app.previa(ctx,input)).toMatchObject({elegiveis:1,bloqueadas:{optOut:1},amostra:'Olá Ana'})
 expect(await app.campanha(ctx,input,'op')).toEqual({campanhaId:'camp',enfileiradas:1})
 expect(await app.campanha(ctx,input,'op')).toEqual({campanhaId:'camp',enfileiradas:1})
 expect(messages).toEqual(['Ana'])
})
it('aniversário respeita 9h locais, opção do salão, opt-out e deduplicação diária',async()=>{
 const {MensagensV3}=await import('@/modules/comunicacao/application/use-cases/MensagensV3')
 const ids=new Set<string>();let enabled=true,now=new Date('2026-10-30T11:59Z')
 const tx = {
  salon: async () => ({ timeZone:'America/Sao_Paulo', nome:'Studio', aniversarioAtivo:enabled, aniversarioTexto:'Parabéns {{cliente}}', cooldownPromoDias: 15 }),
  modelos: async () => [],
  aniversariantes: async (dia: number, mes: number) => {
   expect([dia, mes]).toEqual([30, 10])
   return [
    { id: 'Ana', nome: 'Ana', telefone: '11999999999', optOutComunicacao: false, ultimoContato: null },
    { id: 'Bia', nome: 'Bia', telefone: '11999999999', optOutComunicacao: true, ultimoContato: null },
    { id: 'Liz', nome: 'Liz', telefone: '11999999999', optOutComunicacao: false, ultimoContato: new Date('2026-10-28T12:00Z') },
   ]
  },
  enfileirarAniversarios: async (dados: { chaveIdempotencia: string }[]) => {
   const novos = dados.filter(d => !ids.has(d.chaveIdempotencia))
   for (const d of novos) ids.add(d.chaveIdempotencia)
   return novos.length
  },
 } as unknown as import('@/modules/comunicacao/application/use-cases/MensagensV3').MensagensTx
 const app=new MensagensV3({run:async(_s,_c,fn)=>fn(tx)},()=>now)
 expect(await app.aniversarios('s')).toEqual({enfileiradas:0,motivo:'antes_das_9h'})
 now=new Date('2026-10-30T12:00Z')
 expect(await app.aniversarios('s')).toEqual({enfileiradas:1})
 expect(await app.aniversarios('s')).toEqual({enfileiradas:0})
 enabled=false;expect(await app.aniversarios('s')).toEqual({enfileiradas:0,motivo:'desabilitado'})
 expect([...ids]).toEqual(['aniversario:2026-10-30:Ana'])
})
