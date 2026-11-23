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
it('despesa antiga e estorno entram como variáveis na competência do lançamento',async()=>{
 const {despesaLegada}=await import('@/modules/financeiro/application/use-cases/DespesasV3')
 expect(despesaLegada({id:'l',descricao:'Compra',valor:-42.5,createdAt:new Date('2026-11-01T01:00:00Z')},'America/Sao_Paulo')).toMatchObject({id:'legado:l',categoria:'Outras (antigas)',tipo:'variavel',competencia:'2026-10',valorCentavos:4250})
 expect(despesaLegada({id:'e',descricao:'Estorno',valor:42.5,createdAt:new Date('2026-11-01T04:00:00Z')},'America/Sao_Paulo')).toMatchObject({competencia:'2026-11',valorCentavos:-4250})
})
it('preserva categoria em despesa e recorrência e usa Outros como padrão',async()=>{
 const {validarRecorrente}=await import('@/modules/financeiro/application/use-cases/DespesasV3')
 expect(validarDespesa({descricao:'Luz',valor:20,origem:'pix',tipo:'variavel',competencia:'2026-10',pagaEm:'2026-10-30',categoria:'Luz e água'})).toHaveProperty('categoria','Luz e água')
 expect(validarDespesa({descricao:'Luz',valor:20,origem:'pix',tipo:'variavel',competencia:'2026-10',pagaEm:'2026-10-30'})).toHaveProperty('categoria','Outros')
 expect(validarRecorrente({descricao:'Internet',valor:20,origem:'pix',diaDoMes:1,ativa:true,categoria:'Internet e sistema'})).toHaveProperty('categoria','Internet e sistema')
})
it('mês calcula desempenho por profissional e variação sobre faturamento anterior',async()=>{
 const {montarMes}=await import('@/modules/financeiro/application/queries/mes-v3')
 const out=montarMes('2026-10',{pagamentos:[{data:'2026-10-10',servicos:100,gorjeta:10,profissional:{id:'p',nome:'Ana'}}],creditos:30,estornoReceita:0,estornoGorjeta:0,aluguel:0,despesas:[],repasses:0,saldo:30,faturamentoAnterior:80,partesProfissionais:{p:20}})
 expect(out).toMatchObject({ficouComSalao:80,atendimentos:1,variacaoPct:25,porProfissional:[{profissional:{id:'p',nome:'Ana'},atendimentos:1,faturou:100,ticketMedio:100,parteDela:20}]})
})
it('configura lista de categorias sem perder Outros',async()=>{
 const {validarSecao}=await import('@/modules/identidade/application/configuracoes')
 expect(validarSecao('dinheiro',{categoriasDespesa:['Produtos','Outros']})).toEqual({categoriasDespesa:['Produtos','Outros']})
 expect(()=>validarSecao('dinheiro',{categoriasDespesa:['Produtos']})).toThrow()
})

it('mês expõe valores por profissional em centavos sem mudar valores em reais',async()=>{
 const {montarMes}=await import('@/modules/financeiro/application/queries/mes-v3')
 const p={id:'p',nome:'Ana'}
 const out=montarMes('2026-10',{pagamentos:[{data:'2026-10-10',servicos:10.01,gorjeta:0,profissional:p},{data:'2026-10-11',servicos:10.02,gorjeta:0,profissional:p}],creditos:4.01,estornoReceita:-1,estornoGorjeta:0,estornosPorDia:[{data:'2026-10-10',valor:-1,profissionalId:'p'}],aluguel:0,despesas:[],repasses:0,saldo:0,partesProfissionais:{p:4.01}})
 expect(out.porProfissional).toEqual([{profissional:p,tipoVinculo:'comissionada',atendimentos:2,faturou:19.03,ticketMedio:9.52,parteDela:4.01,ficouComSalao:15.02,faturouCentavos:1903,ticketMedioCentavos:952,parteDelaCentavos:401}])
})
