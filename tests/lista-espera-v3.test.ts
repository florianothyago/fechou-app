import { expect, it } from 'vitest'
import { ProcessarVagaListaEsperaUseCase } from '@/modules/agenda/application/use-cases/ListaEsperaUseCases'
import type { EsperaTx, EsperaItem } from '@/modules/agenda/application/ports/ListaEspera'
it('ordem é preservada; prazo de 30 min vencido passa para próxima compatível',async()=>{
 let now=new Date('2026-10-30T10:00:00Z')
 const rows:EsperaItem[]=[1,2,3].map(posicao=>({id:`e${posicao}`,salonId:'s',clienteId:`c${posicao}`,servicoId:'serv',profissionalId:null,data:'2026-11-02',periodo:posicao===1?'tarde':'manha',posicao,status:'aguardando',avisadaEm:null,expiraEm:null}))
 const avisos:string[]=[]
 const tx={listarPendentes:async()=>rows,regras:async()=>({ativa:true,prazoMin:30}),horarios:async()=>[{inicio:'2026-11-02T10:00',profissionalId:'p'}],atualizar:async(id:string,change:Partial<EsperaItem>)=>{Object.assign(rows.find(r=>r.id===id)!,change)},avisar:async(item:EsperaItem)=>{avisos.push(item.id)}} as unknown as EsperaTx
 const uc=new ProcessarVagaListaEsperaUseCase({run:async fn=>fn(tx)},()=>now)
 await uc.execute('s')
 expect(avisos).toEqual(['e2'])
 expect(rows[1]).toMatchObject({status:'avisada',expiraEm:new Date('2026-10-30T10:30:00Z'),reservadoAte:new Date('2026-10-30T10:30:00Z'),inicioOferta:'2026-11-02T10:00',profissionalOfertaId:'p'})
 expect(rows[1].ofertaToken).toEqual(expect.any(String))
 await uc.execute('s');expect(avisos).toEqual(['e2'])
 now=new Date('2026-10-30T10:30:00Z');await uc.execute('s')
 expect(rows[1].status).toBe('expirou')
 expect(avisos).toEqual(['e2','e3'])
 expect(rows[0].status).toBe('aguardando')
})
it('janela/antecedência/feriado sem horários não gera aviso',async()=>{
 const row:EsperaItem={id:'e',salonId:'s',clienteId:'c',servicoId:'serv',profissionalId:null,data:'2026-11-02',periodo:'qualquer',posicao:1,status:'aguardando',avisadaEm:null,expiraEm:null}
 let avisos=0
 const tx={listarPendentes:async()=>[row],regras:async()=>({ativa:true,prazoMin:30}),horarios:async()=>[],atualizar:async()=>{},avisar:async()=>{avisos++}} as unknown as EsperaTx
 await new ProcessarVagaListaEsperaUseCase({run:async fn=>fn(tx)}).execute('s')
 expect(avisos).toBe(0)
})
it('evento de vaga é aceito somente no salão e agregado correspondentes',async()=>{
 const {validateEvent}=await import('@/shared/events/transactional-outbox')
 const event={eventType:'lista-espera.vaga' as const,schemaVersion:1 as const,salonId:'s',aggregateType:'ListaEspera' as const,aggregateId:'e',occurredAt:new Date(),payload:{salonId:'s',listaEsperaId:'e',clienteId:'c',profissionalId:'p',inicio:'2026-11-02T10:00'}}
 expect(()=>validateEvent({salonId:'s',actorId:'system:lista-espera'},event)).not.toThrow()
 expect(()=>validateEvent({salonId:'outro',actorId:'system:lista-espera'},event)).toThrow()
 expect(()=>validateEvent({salonId:'s',actorId:'system:lista-espera'},{...event,aggregateId:'outra'})).toThrow()
})
