import {expect,it,vi} from 'vitest'
import {prepareProfessionalUpdate,prepareServiceUpdate,validateCatalogCommand} from '@/modules/catalogo/domain/CatalogPolicy'
import {servicos_GET} from '@/modules/catalogo/infrastructure/actions/servicos'
it('valida vencimento mensal e aceita reativação sem alterar outros campos',()=>{
 expect(prepareProfessionalUpdate({ativo:true,aluguelVencimentoDia:12})).toEqual({ativo:true,aluguelVencimentoDia:12})
 expect(prepareServiceUpdate({ativo:true})).toEqual({ativo:true})
 expect(()=>validateCatalogCommand('profissionais','update',{id:'p',aluguelVencimentoDia:32})).toThrow()
})
it('incluir inativos mantém filtro do salão e devolve a situação',async()=>{
 const findMany=vi.fn(async()=>[{id:'s1',nome:'Serviço',ativo:false,precoBase:20,duracaoMinutos:30,categoria:null,descricaoVitrine:null,fotos:[],profissionaisHabilitados:[],reguasCompartilhadas:[],reguas:[],upsells:[]}])
 const rows=await servicos_GET({salonId:'s',userId:'u',role:'gestor',profissionalId:null},{servico:{findMany}} as never,true)
 expect(findMany).toHaveBeenCalledWith(expect.objectContaining({where:{salonId:'s'}}))
 expect(rows[0]).toMatchObject({ativo:false})
})
