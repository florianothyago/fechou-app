import { expect, it } from 'vitest'
import { serieSemanal } from '@/modules/financeiro/application/use-cases/GanhosProfissional'
import { proximoVencimentoRepasse } from '@/modules/financeiro/application/queries/proximo-repasse'
it('agrupa dias do mês em até cinco semanas sem perder dias 29 a 31',()=>{
 const rows=serieSemanal([{data:'2026-10-01',total:10},{data:'2026-10-07',total:20},{data:'2026-10-08',total:30},{data:'2026-10-31',total:40}],{de:'2026-10-01',ate:'2026-10-31'})
 expect(rows).toHaveLength(5)
 expect(rows[0]).toEqual({semana:1,inicio:'2026-10-01',fim:'2026-10-07',valor:30})
 expect(rows[4]).toEqual({semana:5,inicio:'2026-10-29',fim:'2026-10-31',valor:40})
 expect(rows.reduce((s,r)=>s+r.valor,0)).toBe(100)
})
it('calcula quinzenal 1/16 e mensal dia 1 às 18h no fuso, sem efetuar pagamento',()=>{
 expect(proximoVencimentoRepasse({frequencia:'quinzenal'},'America/Sao_Paulo',new Date('2026-10-15T22:00Z'))).toMatchObject({quando:'2026-10-16T18:00'})
 expect(proximoVencimentoRepasse({frequencia:'quinzenal'},'America/Sao_Paulo',new Date('2026-10-16T22:00Z'))).toMatchObject({quando:'2026-11-01T18:00'})
 expect(proximoVencimentoRepasse({frequencia:'mensal'},'America/Sao_Paulo',new Date('2026-10-30T12:00Z'))).toMatchObject({quando:'2026-11-01T18:00'})
})
it('apelido só abre rota pública do salão e não expõe páginas internas',async()=>{
 const {proxy}=await import('@/proxy'),{NextRequest}=await import('next/server')
 expect((await proxy(new NextRequest('http://localhost/studio/bruna'))).status).toBe(200)
 for(const path of ['/profissional/ganhos','/profissional/perfil','/api/clientes']) expect((await proxy(new NextRequest('http://localhost'+path))).status).not.toBe(200)
 const {validateCatalogCommand}=await import('@/modules/catalogo/domain/CatalogPolicy')
 for(const apelido of ['x','Ana','agendar','a/b','a'.repeat(31)]) expect(()=>validateCatalogCommand('profissionais','update',{id:'p',apelido})).toThrow()
 expect(()=>validateCatalogCommand('profissionais','update',{id:'p',apelido:'bruna'})).not.toThrow()
})
it('escala efetiva limita o turno próprio ao salão e mantém dias de folga',async()=>{
 const {escalaEfetiva}=await import('@/modules/identidade/application/escala')
 const result=escalaEfetiva([{diaSemana:1,abreMin:480,fechaMin:1200}],[{diaSemana:1,abreMin:540,fechaMin:1080}],{horaAbertura:480,horaFechamento:1200})
 expect(result[1]).toEqual({diaSemana:1,abreMin:540,fechaMin:1080})
 expect(result[2]).toEqual({diaSemana:2,abreMin:null,fechaMin:null})
})
