import { expect, it } from 'vitest'
import { montarSugestaoRetorno } from '@/modules/agenda/application/queries/sugestao-retorno'

it('sugere horários disponíveis a partir do ciclo e limita a três datas', async () => {
 const result=await montarSugestaoRetorno({ultima:'2026-10-01',hoje:'2026-10-30',cicloDias:35,janelaDias:60},async data=>({horarios:[{inicio:data+'T09:00',profissionalId:'p'},{inicio:data+'T10:00',profissionalId:'p'}]}))
 expect(result).toEqual({cicloDias:35,ritmoSemanas:5,horarios:['2026-11-05T09:00','2026-11-06T09:00','2026-11-07T09:00']})
})
