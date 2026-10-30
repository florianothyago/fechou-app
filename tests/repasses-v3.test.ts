import { expect,it } from 'vitest'
import { validarRegraRepasse } from '@/modules/financeiro/application/use-cases/RepassesV3'
import { proximoVencimentoRepasse } from '@/modules/financeiro/application/queries/proximo-repasse'
it('regra padrão e edição preservam pagamento manual com dias válidos',()=>{
 expect(validarRegraRepasse({frequencia:'quinzenal'})).toEqual({frequencia:'quinzenal',diaSemana:null,diasMes:[1,16],hora:'18:00'})
 expect(validarRegraRepasse({frequencia:'mensal',diasMes:[31],hora:'17:30'})).toMatchObject({diasMes:[31],hora:'17:30'})
 for(const input of [{frequencia:'semanal'},{frequencia:'mensal',diasMes:[1,16]},{frequencia:'quinzenal',diasMes:[16,16]},{frequencia:'diaria',hora:'25:00'}])expect(()=>validarRegraRepasse(input)).toThrow()
 expect(proximoVencimentoRepasse({frequencia:'mensal',diasMes:[31]},'America/Sao_Paulo',new Date('2026-02-01T00:00Z'))).toMatchObject({quando:'2026-02-28T18:00'})
})
it('repasse parcial sai por PIX e a condição do saldo impede segunda saída acima do restante',async()=>{
 const {FinanceiroUseCases}=await import('@/modules/financeiro/application/use-cases/FinanceiroUseCases')
 let saldo=100;const rows:unknown[]=[]
 const tx={activeIdentity:async()=>({userId:'u',salonId:'s',papel:'gestor',profissionalId:null,professionalSalonId:null,professionalActive:null}),activeProfessionalIds:async()=>['p'],loadBalance:async()=>({nome:'Ana',saldoAPagar:saldo}),changeBalance:async(_id:string,delta:number,min:number)=>{if(saldo<min)return false;saldo+=delta;return true},appendLedger:async (row:import('@/modules/financeiro/application/ports/FinanceiroTx').LedgerWrite)=>{rows.push(row);return {id:'l',valor:row.valor}}} as unknown as import('@/modules/financeiro/application/ports/FinanceiroTx').FinanceiroTx
 const events:unknown[]=[]
 const factory={forActor:()=>({execute:async<R>(_c:unknown,_codec:unknown,cb:import('@/shared/application/ports/IDurableOperation').OperationCallbacks<typeof tx,R>)=>{await cb.authorize(tx);const out=await cb.mutate(tx);events.push(...out.events);return out.result},run:async<R>(fn:(port:typeof tx)=>Promise<R>)=>fn(tx)})}
 const app=new FinanceiroUseCases({} as import('@/modules/financeiro/application/ports/IFinanceiroRepository').IFinanceiroRepository,factory)
 const ctx={salonId:'s',userId:'u',role:'gestor' as const,profissionalId:null}
 expect(await app.pagar(ctx,{profissionalId:'p',valor:40},'1')).toEqual({profissional:'Ana',valorRepasse:40,saldoRestante:60})
 expect(rows[0]).toMatchObject({formaSaida:'pix',valor:-40})
 expect(events[0]).toMatchObject({eventType:'repasse.registrado',payload:{forma:'pix'}})
 await expect(app.pagar(ctx,{profissionalId:'p',valor:70},'2')).rejects.toThrow('saldo')
 expect(saldo).toBe(60)
 expect(rows).toHaveLength(1)
})
