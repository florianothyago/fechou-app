import { expect, it, vi } from 'vitest'
import { servicos_GET } from '@/modules/catalogo/infrastructure/actions/servicos'
import { profissionais_GET } from '@/modules/catalogo/infrastructure/actions/profissionais'
const ctx={salonId:'s',userId:'u',role:'gestor' as const,profissionalId:null}
it('serviços preservam dados legados e incluem fotos e profissionais habilitadas',async()=>{
 const {fotosMemoria}=await import('@/modules/catalogo/infrastructure/ArmazenamentoFotosMemoria')
 await fotosMemoria.gravar('s/foto',new Uint8Array([1]))
 const db={servico:{findMany:vi.fn(async()=>[{id:'serv',nome:'Corte',precoBase:20,duracaoMinutos:30,categoria:'cabelo',descricaoVitrine:'Corte',upsells:[],reguas:[],fotos:[{id:'f',caminho:'s/foto',ordem:1}],profissionaisHabilitados:[{profissional:{id:'p',nome:'Ana'}}],reguasCompartilhadas:[]}])}}
 const result=await servicos_GET(ctx,db as never)
 expect(result[0]).toMatchObject({id:'serv',categoria:'cabelo',descricaoVitrine:'Corte',profissionais:[{id:'p',nome:'Ana'}],fotos:[{id:'f',url:expect.any(String),ordem:1}]})
 expect(result[0]).not.toHaveProperty('naVitrine')
})
it('profissionais expõem contato, serviços, regra e acesso sem dados de credenciais',async()=>{
 const db={profissional:{findMany:vi.fn(async()=>[{id:'p',nome:'Ana',tipoVinculo:'comissionada',geraFinanceiro:true,aluguelMensal:0,whatsapp:'11999999999',especialidade:'Cabelo',chavePix:'ana@example.com',servicosHabilitados:[{servicoId:'serv'}],regraRepasse:null,usuarios:[{id:'u'}],conviteExpiraEm:null}])}}
 const result=await profissionais_GET(ctx,db as never)
 expect(result[0]).toMatchObject({whatsapp:'11999999999',especialidade:'Cabelo',chavePix:'ana@example.com',servicoIds:['serv'],regraRepasse:null,acesso:{status:'usa_app',conviteExpiraEm:null}})
 expect(result[0]).not.toHaveProperty('usuarios')
})
it('régua compartilhada lista vários serviços sem duplicar o vínculo legado',async()=>{
 const {reguas_GET}=await import('@/modules/catalogo/infrastructure/actions/reguas')
 const first={id:'a',nome:'Corte'},second={id:'b',nome:'Escova'}
 const findMany=vi.fn(async()=>[{id:'r',nome:'Padrão',servicoId:'a',servico:first,percentualA:30,percentualB:20,percentualC:50,servicos:[{servico:first},{servico:second}]}])
 const result=await reguas_GET(ctx,{reguaComissao:{findMany},reguaComissaoAdicional:{findMany:async()=>[]}} as never)
 expect(result.servicos[0].servicos).toEqual([first,second])
 expect(findMany).toHaveBeenCalledWith(expect.objectContaining({where:{OR:[{salonId:'s'},{servico:{salonId:'s'}}]}}))
})
it('escritas preservam campos opcionais e validam vínculos compartilhados',async()=>{
 const {prepareServiceWrite,prepareProfessionalUpdate,validateCatalogCommand}=await import('@/modules/catalogo/domain/CatalogPolicy')
 expect(prepareServiceWrite({nome:'Corte',precoBase:20,duracaoMinutos:30,categoria:'cabelo',descricaoVitrine:'Novo'})).toMatchObject({categoria:'cabelo',descricaoVitrine:'Novo'})
 expect(prepareProfessionalUpdate({whatsapp:null,especialidade:'Cabelo'})).toEqual({whatsapp:null,especialidade:'Cabelo'})
 expect(()=>validateCatalogCommand('reguas','update',{id:'r',tipo:'servico',servicoIds:['a','a']})).toThrow()
 expect(()=>validateCatalogCommand('reguas','create',{tipo:'servico',nome:'Padrão',percentualA:30,percentualB:20,percentualC:50,servicoIds:['a','b']})).not.toThrow()
})
it('cadastro prepara e valida chave Pix para persistência',async()=>{
 const {prepareProfessionalWrite,prepareProfessionalUpdate,validateCatalogCommand}=await import('@/modules/catalogo/domain/CatalogPolicy')
 expect(prepareProfessionalWrite({nome:'Ana',tipoVinculo:'comissionada',chavePix:'ana@example.com'})).toHaveProperty('chavePix','ana@example.com')
 expect(prepareProfessionalUpdate({chavePix:null})).toHaveProperty('chavePix',null)
 expect(()=>validateCatalogCommand('profissionais','update',{id:'p',chavePix:'x'.repeat(300)})).toThrow()
})
