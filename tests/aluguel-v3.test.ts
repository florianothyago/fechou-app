import {expect,it} from 'vitest'
import { validarAluguel, aluguelPagoNoMes } from '@/modules/financeiro/application/use-cases/AluguelV3'
it('aceita recebimento positivo em centavos e reconhece o valor líquido do mês',()=>{
 expect(validarAluguel({mes:'2026-10',valor:100.25,forma:'pix'})).toEqual({mes:'2026-10',valorCentavos:10025,forma:'pix'})
 expect(aluguelPagoNoMes(10000,[{valorCentavos:10000},{valorCentavos:-1000}])).toBe(false)
 expect(aluguelPagoNoMes(10000,[{valorCentavos:6000},{valorCentavos:4000}])).toBe(true)
 expect(()=>validarAluguel({mes:'2026-13',valor:1,forma:'pix'})).toThrow()
})
it('registro e estorno repetidos não duplicam o valor e exigem o mesmo ator',async()=>{
 const {vi}=await import('vitest');vi.resetModules()
 const rows:Array<{id:string;salonId:string;profissionalId:string;mes:string;valorCentavos:number;forma:string;registradoPor:string;chaveIdempotencia:string;estornoDeId:string|null;em:Date}>=[]
 const tx={usuario:{findUnique:async()=>({id:'u',salonId:'s',papel:'gestor',profissionalId:null,profissional:null})},profissional:{findFirst:async()=>({id:'p'})},recebimentoAluguel:{findUnique:async({where}:{where:{salonId_chaveIdempotencia:{salonId:string;chaveIdempotencia:string}}})=>rows.find(r=>r.salonId===where.salonId_chaveIdempotencia.salonId&&r.chaveIdempotencia===where.salonId_chaveIdempotencia.chaveIdempotencia)??null,findFirst:async({where}:{where:{id:string;salonId:string}})=>{const row=rows.find(r=>r.id===where.id&&r.salonId===where.salonId&&!r.estornoDeId);return row?{...row,estorno:rows.find(r=>r.estornoDeId===row.id)??null}:null},create:async({data}:{data:Omit<(typeof rows)[number],'id'|'em'|'estornoDeId'>&{estornoDeId?:string}})=>{const row={...data,id:`a${rows.length+1}`,em:new Date(),estornoDeId:data.estornoDeId??null};rows.push(row);return row}}}
 vi.doMock('@/lib/db',()=>({db:{}}));vi.doMock('@/shared/serializable-retry/with-serializable-tx',()=>({withSerializableTx:async(_db:unknown,fn:(t:typeof tx)=>unknown)=>fn(tx)}))
 try{const {registrarAluguel,estornarAluguel}=await import('@/modules/financeiro/infrastructure/PrismaAluguelV3');const ctx={salonId:'s',userId:'u',role:'gestor' as const,profissionalId:null};const body={mes:'2026-10',valor:100,forma:'pix'};const first=await registrarAluguel(ctx,'p',body,'op');expect((await registrarAluguel(ctx,'p',body,'op')).id).toBe(first.id);await expect(registrarAluguel(ctx,'p',{...body,valor:99},'op')).rejects.toMatchObject({statusCode:409});const estorno=await estornarAluguel(ctx,first.id,'e');expect(estorno.valorCentavos).toBe(-10000);expect((await estornarAluguel(ctx,first.id,'e')).id).toBe(estorno.id);await expect(estornarAluguel(ctx,first.id,'novo')).rejects.toMatchObject({statusCode:409});expect(rows).toHaveLength(2)}finally{vi.doUnmock('@/lib/db');vi.doUnmock('@/shared/serializable-retry/with-serializable-tx');vi.resetModules()}
})
