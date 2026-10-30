import { expect, it } from 'vitest'
import { montarCaixaDia, formasCaixa, diaCaixa } from '@/modules/financeiro/application/use-cases/CaixaV3'
it('esperado da gaveta inclui troco e despesas; repasse desconta só PIX',()=>{
 const result=montarCaixaDia('2026-10-30',{trocoInicial:50,entradas:[{id:'a',forma:'dinheiro',valor:100,ocorridoEm:new Date('2026-10-30T12:00Z')},{id:'b',forma:'pix',valor:200,ocorridoEm:new Date('2026-10-30T12:00Z')}],despesasGaveta:20,repasses:30,comandasAbertas:[],tardios:[]})
 expect(result.esperado.find(x=>x.forma==='dinheiro')?.valor).toBe(130)
 expect(result.esperado.find(x=>x.forma==='pix')?.valor).toBe(170)
 expect(result.esperado.map(x=>x.forma)).toEqual(formasCaixa)
})
it('pagamento posterior ao fechamento entra no dia seguinte no fuso do salão',()=>{
 const fechamentos=[{data:'2026-10-30',fechadoEm:new Date('2026-10-30T21:00Z')}]
 expect(diaCaixa(new Date('2026-10-30T21:01Z'),'America/Sao_Paulo',fechamentos)).toBe('2026-10-31')
 expect(diaCaixa(new Date('2026-10-30T20:59Z'),'America/Sao_Paulo',fechamentos)).toBe('2026-10-30')
})
it('exige motivo da diferença, salva conferência imutável e impede segundo fechamento',async()=>{
 const {CaixaV3}=await import('@/modules/financeiro/application/use-cases/CaixaV3')
 const {vi}=await import('vitest')
 const ctx={salonId:'s',userId:'u',role:'gestor' as const,profissionalId:null}
 const dados={trocoInicial:0,entradas:[],despesasGaveta:0,repasses:0,comandasAbertas:[],tardios:[]}
 let snapshot:import('@/modules/financeiro/application/use-cases/CaixaV3').CaixaDia|null=null
 const publicar=vi.fn(),gravar=vi.fn(async()=>({id:'c',usuario:{id:'u',nome:'Ana'}}))
 const port={carregar:async()=>({snapshot,fechado:!!snapshot,dados,timeZone:'America/Sao_Paulo'}),gravar,salvarSnapshot:async(_id:string,dia:NonNullable<typeof snapshot>)=>{snapshot=dia},publicar}
 const app=new CaixaV3({run:async(_ctx,fn)=>fn(port)},()=>new Date('2026-10-30T22:00Z'))
 const formas=formasCaixa.map(forma=>({forma,informado:forma==='pix'?10:0}))
 await expect(app.fechar(ctx,{data:'2026-10-30',formas})).rejects.toMatchObject({code:'MOTIVO_OBRIGATORIO'})
 expect(gravar).not.toHaveBeenCalled()
 const result=await app.fechar(ctx,{data:'2026-10-30',formas,motivo:'Conferência presencial'})
 expect(result.fechamento?.formas.find(x=>x.forma==='pix')).toMatchObject({esperado:0,informado:10,diferenca:10,motivo:'Conferência presencial'})
 dados.trocoInicial=99
 expect(await app.ler(ctx,'2026-10-30')).toEqual(result)
 await expect(app.fechar(ctx,{data:'2026-10-30',formas})).rejects.toMatchObject({code:'CAIXA_JA_FECHADO'})
 expect(publicar).toHaveBeenCalledOnce()
 expect(()=>app.ler({...ctx,role:'recepcionista'},'2026-10-30')).toThrowError(expect.objectContaining({statusCode:403}))
})
it('prévia confere todas as formas sem gravar caixa e calcula a diferença no servidor',async()=>{
 const {CaixaV3}=await import('@/modules/financeiro/application/use-cases/CaixaV3')
 const {vi}=await import('vitest')
 const grava=vi.fn(),dados={trocoInicial:50,entradas:[{id:'p',forma:'pix',valor:20,ocorridoEm:new Date()}],despesasGaveta:5,repasses:0,comandasAbertas:[],tardios:[]}
 const tx={carregar:async()=>({snapshot:null,fechado:false,dados,timeZone:null}),gravar:grava} as unknown as import('@/modules/financeiro/application/use-cases/CaixaV3').CaixaTx
 const app=new CaixaV3({run:async(_ctx,fn)=>fn(tx)})
 const result=await app.previa({salonId:'s',userId:'u',role:'gestor',profissionalId:null},{data:'2026-10-30',formas:formasCaixa.map(forma=>({forma,informado:forma==='pix'?17:0}))})
 expect(result.formas.find(x=>x.forma==='pix')).toMatchObject({esperado:20,informado:17,diferenca:-3})
 expect(grava).not.toHaveBeenCalled()
})
it('mostra fechamento antigo pelo total sem inventar conferência por forma',async()=>{
 const {CaixaV3}=await import('@/modules/financeiro/application/use-cases/CaixaV3')
 const tx={carregar:async()=>({snapshot:null,fechado:true,legadoTotal:125.50,dados:{trocoInicial:0,entradas:[],despesasGaveta:0,repasses:0,comandasAbertas:[],tardios:[]},timeZone:null})} as unknown as import('@/modules/financeiro/application/use-cases/CaixaV3').CaixaTx
 const app=new CaixaV3({run:async(_ctx,fn)=>fn(tx)})
 expect(await app.ler({salonId:'s',userId:'u',role:'gestor',profissionalId:null},'2026-10-30')).toEqual({data:'2026-10-30',fechado:true,legado:true,total:125.50,descricao:'Fechamento antigo, sem detalhe'})
})
it('recebimento de aluguel compõe caixa sem contar como comanda',()=>{
 const dia=montarCaixaDia('2026-10-30',{trocoInicial:0,entradas:[{id:'p',forma:'pix',valor:100,ocorridoEm:new Date()},{id:'a',forma:'pix',valor:50,ocorridoEm:new Date(),tipo:'aluguel'}],despesasGaveta:0,repasses:0,comandasAbertas:[],tardios:[]})
 expect(dia.recebido).toEqual({valor:150,quantidade:1})
})
