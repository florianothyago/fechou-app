import { describe, expect, it } from 'vitest'
import { validarPerfilPublico, VerificarTelefoneUseCase } from '@/modules/clientes/application/perfil-publico'

describe('perfil público v3',()=>{
 it('exige consentimento e valida aniversário sem ano, e-mail e tipos de cuidado',()=>{
  expect(()=>validarPerfilPublico({cuidados:[{tipo:'alergia',texto:'Látex'}]})).toThrowError(expect.objectContaining({code:'CONSENTIMENTO_OBRIGATORIO'}))
  expect(validarPerfilPublico({aniversario:{dia:29,mes:2},email:' nome@example.com ',cuidados:[{tipo:'alergia',texto:' Látex '}],consentimentoCuidados:true})).toMatchObject({email:'nome@example.com',cuidados:[{tipo:'alergia',texto:'Látex'}]})
  for(const input of [{aniversario:{dia:31,mes:2}},{email:'inválido'},{cuidados:[{tipo:'x',texto:'a'}],consentimentoCuidados:true},{clienteId:'alheio'}]) expect(()=>validarPerfilPublico(input)).toThrow()
 })
 it('preserva tentativas erradas, bloqueia a sexta e consome um código uma única vez',async()=>{
  const now=new Date('2026-10-30T10:00:00Z')
  const row={id:'v',codigoHash:'hash:123456',expiraEm:new Date(now.getTime()+600000),tentativas:0,consumidoEm:null as Date|null}
  const tx={ultima:async()=>row,tentar:async(id:string,consumido:Date|null)=>{row.tentativas++;row.consumidoEm=consumido},cliente:async()=>({id:'c',nome:'Ana'})}
  type Tx=typeof tx
  const repo={run:async<T>(fn:(value:Tx)=>Promise<T>)=>fn(tx)}
  const uc=new VerificarTelefoneUseCase(repo,{hash:(code:string)=>'hash:'+code,grant:async()=> 'grant'},()=>now)
  for(let i=0;i<5;i++) await expect(uc.execute('s','11999999999','000000')).rejects.toMatchObject({statusCode:401})
  await expect(uc.execute('s','11999999999','123456')).rejects.toMatchObject({statusCode:429})
  row.tentativas=0
  expect(await uc.execute('s','11999999999','123456')).toEqual({grant:'grant',cliente:{nome:'Ana'}})
  await expect(uc.execute('s','11999999999','123456')).rejects.toMatchObject({statusCode:401})
 })
 it('não aceita código vencido nem consulta cliente antes da prova de posse',async()=>{
  let consultas=0
  const tx={ultima:async()=>({id:'v',codigoHash:'h',expiraEm:new Date(0),tentativas:0,consumidoEm:null}),tentar:async()=>{},cliente:async()=>{consultas++;return {id:'c',nome:'Ana'}}}
  const uc=new VerificarTelefoneUseCase({run:async fn=>fn(tx)},{hash:()=> 'h',grant:async()=> 'grant'},()=>new Date())
  await expect(uc.execute('s','11999999999','123456')).rejects.toMatchObject({statusCode:401})
  expect(consultas).toBe(0)
 })
})
