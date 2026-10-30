import { expect, it } from 'vitest'
import { validarDespesa, vencimentoRecorrente } from '@/modules/financeiro/application/use-cases/DespesasV3'
it('valida centavos, origem, competência e dia civil sem aceitar valor fracionário de centavo',()=>{
 expect(validarDespesa({descricao:'Luz',valor:120.35,origem:'pix',tipo:'variavel',competencia:'2026-10',pagaEm:'2026-10-30'})).toMatchObject({valorCentavos:12035})
 for(const extra of [{valor:-1},{valor:1.001},{origem:'outro'},{competencia:'2026-13'},{pagaEm:'2026-02-30'}]) expect(()=>validarDespesa({descricao:'Luz',valor:120,origem:'pix',tipo:'variavel',competencia:'2026-10',pagaEm:'2026-10-30',...extra})).toThrow()
})
it('recorrência do dia 31 vence no último dia de fevereiro',()=>{
 expect(vencimentoRecorrente('2024-02',31)).toBe('2024-02-29')
 expect(vencimentoRecorrente('2026-02',31)).toBe('2026-02-28')
})
it('rotina mensal é idempotente e variável só gera lembrete',async()=>{
 const {DespesasV3}=await import('@/modules/financeiro/application/use-cases/DespesasV3')
 const rows:import('@/modules/financeiro/application/use-cases/DespesasV3').DespesaRegistro[]=[]
 const r=[{id:'fixa',descricao:'Aluguel',valorCentavos:10000,diaDoMes:31,origem:'pix',ativa:true},{id:'variavel',descricao:'Luz',valorCentavos:null,diaDoMes:10,origem:'pix',ativa:true}]
 const tx={hoje:async()=> '2026-02-28',recorrentes:async()=>r,jaLancada:async(id:string)=>rows.some(x=>x.recorrenteId===id),criar:async(d:import('@/modules/financeiro/application/use-cases/DespesasV3').DespesaWrite,now:Date)=>{const row={...d,id:'d',pagaEm:new Date(d.pagaEm+'T00:00Z'),criadaEm:now,recorrenteId:d.recorrenteId??null};rows.push(row);return row},listar:async()=>rows,salvarRecorrente:async()=>r[0]}
 const app=new DespesasV3({run:async(_s,_ctx,fn)=>fn(tx)},()=>new Date('2026-02-28T12:00Z'))
 expect(await app.processar('s')).toEqual({criadas:1,competencia:'2026-02'})
 expect(await app.processar('s')).toEqual({criadas:0,competencia:'2026-02'})
 expect(rows).toHaveLength(1)
 const out=await app.listar({salonId:'s',userId:'u',role:'gestor',profissionalId:null},'2026-02')
 expect(out.total).toBe(100)
 expect(out.lembretes).toEqual([{recorrenteId:'variavel',descricao:'Luz',dia:10}])
})
it('mês reconcilia despesas, aluguel, gorjetas e estorno por competência e exporta CSV',async()=>{
 const {montarMes,mesCSV}=await import('@/modules/financeiro/application/queries/mes-v3')
 const out=montarMes('2026-10',{pagamentos:[{data:'2026-10-10',servicos:100,gorjeta:10}],creditos:30,estornoReceita:-20,estornoGorjeta:0,estornosPorDia:[{data:'2026-10-10',valor:-20}],aluguel:200,despesas:[{tipo:'fixa',valorCentavos:5000},{tipo:'variavel',valorCentavos:1000}],repasses:15,saldo:15})
 expect(out).toMatchObject({faturamento:80,comissoes:20,gorjetas:10,aluguelSublocadas:200,resultado:200})
 expect(out.porDia.reduce((s,x)=>s+x.faturamento,0)).toBe(out.faturamento)
 expect(mesCSV(out)).toContain('"2026-10";"80";"20";"10"')
})
