import { expect, it } from 'vitest'
import { validarPrazoLink, validarSlotV3 } from '@/modules/agenda/application/queries/regras-publicas-v3'
const rules={timeZone:'America/Sao_Paulo',janelaReservaDias:60,antecedenciaReservaMin:120,limiteCancelamentoLinkMin:1440,funcionamento:{abreMin:480,fechaMin:1080},feriado:null,escala:[]}
it('interpreta prazo no fuso do salão e permite exatamente 24 horas',()=>{
 expect(()=>validarPrazoLink('2026-10-31T10:00',rules,new Date('2026-10-30T13:00:00Z'))).not.toThrow()
 expect(()=>validarPrazoLink('2026-10-31T10:00',rules,new Date('2026-10-30T13:00:01Z'))).toThrowError(expect.objectContaining({code:'FORA_DO_PRAZO_LINK',statusCode:409}))
})
it('rejeita reserva sem antecedência, fora da janela, no feriado e na folga',()=>{
 const now=new Date('2026-10-30T11:00:00Z')
 for(const [date,r] of [['2026-10-30T09:30',rules],['2027-01-01T12:00',rules],['2026-10-30T12:00',{...rules,feriado:{fechado:true,abreMin:null,fechaMin:null}}],['2026-10-30T12:00',{...rules,escala:[{diaSemana:5,abreMin:null,fechaMin:null}]}]] as const) expect(()=>validarSlotV3(date,30,r,now,true)).toThrow()
 expect(()=>validarSlotV3('2026-10-30T10:00',30,rules,now,true)).not.toThrow()
})
it('resumo não divulga dados da cliente e ofertas preservam a profissional',async()=>{
 const {ampliarResumo,ofertarHorarios,detalheAutorizado}=await import('@/modules/agenda/application/queries/minha-reserva-v3')
 const a={id:'a',salonId:'s',publicActorId:'public:1',dataHora:new Date('2026-11-02T10:00:00Z'),status:'agendado',profissionalId:'p',servicoId:'serv',profissional:{id:'p',nome:'Ana'},servico:{precoBase:50},adicionais:[{adicional:{id:'ad',nome:'Adicional',preco:10}}],salon:{slug:'s',timeZone:'America/Sao_Paulo',limiteCancelamentoLinkMin:1440,endereco:'Rua A',comoChegar:null,janelaReservaDias:60}}
 const summary={id:'a',status:'agendado',dataHoraCivil:'2026-11-02T10:00',duracaoMinutos:30,profissional:{id:'p',nome:'Ana'},servico:{id:'serv',nome:'Corte'}}
 expect(ampliarResumo(summary,a)).toMatchObject({valorEstimado:60,podeAlterarAte:'2026-11-01T13:00:00.000Z',adicionais:[{id:'ad'}],salao:{whatsapp:null}})
 expect(ampliarResumo(summary,a)).not.toHaveProperty('cliente')
 await expect(detalheAutorizado({salonId:'outro',actorId:'public:1',role:'public',bookingId:'a'},'a',async()=>a)).rejects.toMatchObject({statusCode:403})
 const result=await ofertarHorarios(a,async data=>({horarios:[{inicio:`${data}T10:00`,profissionalId:'p'},{inicio:`${data}T11:00`,profissionalId:'outra'},{inicio:`${data}T12:00`,profissionalId:'p'},{inicio:`${data}T13:00`,profissionalId:'p'}]}),new Date('2026-10-30T13:00:00Z'))
 expect(result.ofertas).toHaveLength(3)
 expect(result.ofertas.every(o=>o.profissional.id==='p')).toBe(true)
 expect(result.ofertas.map(o=>o.inicio)).not.toContain('2026-11-02T10:00')
})
it('grants têm finalidade e salão próprios; links pessoais não abrem reservas arbitrárias',async()=>{
 const {vi}=await import('vitest');vi.stubEnv('JWT_SECRET','test-only-secret-with-at-least-thirty-two-characters')
 const {customerGrant,customerIdentity,bookingActor,personalLinkToken,personalLinkIdentity}=await import('@/shared/http/public-booking')
 const grant=await customerGrant('s','c')
 expect(await customerIdentity(grant)).toEqual({salonId:'s',clienteId:'c'})
 await expect(bookingActor(grant,'alheia')).rejects.toMatchObject({statusCode:401})
 const link=await personalLinkToken('s','c')
 expect(await personalLinkIdentity(link)).toEqual({salonId:'s',clienteId:'c'})
 await expect(customerIdentity(link)).rejects.toMatchObject({statusCode:401})
 await expect(personalLinkIdentity(link+'adulterado')).rejects.toMatchObject({statusCode:401})
 vi.unstubAllEnvs()
})
it('reserva pública não revela o nome salvo de cliente encontrado pelo telefone',async()=>{
 const {CriarReservaUseCase}=await import('@/modules/agenda/application/use-cases/AgendaUseCases')
 const {vi}=await import('vitest')
 const tx={salonExists:async()=>true,findCreateReplayBinding:async()=>({receiptExists:false}),activeProfessional:async()=>({id:'p',nome:'Ana'}),activeService:async()=>({id:'serv',nome:'Corte',precoBase:50,duracaoMinutos:30,upsells:[]}),loadOpeningHours:async()=>({horaAbertura:480,horaFechamento:1080}),occupied:async()=>[],activeCustomerByPhone:async()=>({id:'c',nome:'NOME PRIVADO'}),createBooking:async()=>({id:'a'}),linkExtra:vi.fn()}
 const factory={forActor:()=>({execute:async<R>(_command:unknown,_codec:unknown,callbacks:{authorize(tx:unknown):Promise<void>;mutate(tx:unknown):Promise<{result:R}>})=>{await callbacks.authorize(tx);return (await callbacks.mutate(tx)).result}})}
 const uc=new CriarReservaUseCase(factory as unknown as import('@/modules/agenda/application/ports/AgendaTx').IAgendaCommandsFactory,{create:async()=> 'grant'})
 const result=await uc.execute({salonId:'s',actorId:'public:a',role:'public'},{profissionalId:'p',servicoId:'serv',dataHora:'2026-11-02T10:00',clienteNome:'Nome digitado',clienteTelefone:'11999999999'},'op')
 expect(result.cliente).toBe('Nome digitado')
 expect(result.grantPerfil).toBeUndefined()
 expect(JSON.stringify(result)).not.toContain('NOME PRIVADO')
})
it('reserva pública entrega grant somente para cliente recém-criada e preserva no recibo',async()=>{
 const {CriarReservaUseCase}=await import('@/modules/agenda/application/use-cases/AgendaUseCases')
 const {agendaCreatedReceiptCodec}=await import('@/modules/agenda/domain/AgendamentoStatusMachine')
 const tx={salonExists:async()=>true,findCreateReplayBinding:async()=>({receiptExists:false}),activeProfessional:async()=>({id:'p',nome:'Ana'}),activeService:async()=>({id:'serv',nome:'Corte',precoBase:50,duracaoMinutos:30,upsells:[]}),loadOpeningHours:async()=>({horaAbertura:480,horaFechamento:1080}),occupied:async()=>[],activeCustomerByPhone:async()=>null,createCustomer:async()=>({id:'c',nome:'Nova'}),createBooking:async()=>({id:'a'}),linkExtra:async()=>{}}
 const factory={forActor:()=>({execute:async<R>(_command:unknown,_codec:unknown,callbacks:{authorize(tx:unknown):Promise<void>;mutate(tx:unknown):Promise<{result:R}>})=>{await callbacks.authorize(tx);return (await callbacks.mutate(tx)).result}})}
 const uc=new CriarReservaUseCase(factory as unknown as import('@/modules/agenda/application/ports/AgendaTx').IAgendaCommandsFactory,{create:async()=> 'booking',createCustomerGrant:async()=> 'profile'})
 const result=await uc.execute({salonId:'s',actorId:'public:a',role:'public'},{profissionalId:'p',servicoId:'serv',dataHora:'2026-11-02T10:00',clienteNome:'Nova',clienteTelefone:'11999999999'},'op')
 expect(result.grantPerfil).toBe('profile')
 expect(agendaCreatedReceiptCodec.decode(agendaCreatedReceiptCodec.encode(result)).grantPerfil).toBe('profile')
})
it('código curto não revela token e muda a cada geração',async()=>{
 const {novoCodigoCurto,hashCodigoCurto}=await import('@/shared/http/public-booking')
 const a=novoCodigoCurto(), b=novoCodigoCurto()
 expect(a).not.toBe(b);expect(a).toMatch(/^[A-Za-z0-9_-]{24}$/)
 expect(hashCodigoCurto(a)).toMatch(/^[a-f0-9]{64}$/);expect(hashCodigoCurto(a)).not.toBe(a)
})
