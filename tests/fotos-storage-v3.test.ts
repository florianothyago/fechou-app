import { expect, it, vi, afterEach } from 'vitest'
import sharp from 'sharp'
import { ArmazenamentoFotosMemoria } from '@/modules/catalogo/infrastructure/ArmazenamentoFotosMemoria'
afterEach(()=>{vi.doUnmock('@/lib/db');vi.doUnmock('@/shared/serializable-retry/with-serializable-tx');vi.resetModules()})
it('usa a porta injetada e desfaz o arquivo se a transação recusar a quarta foto',async()=>{
 const storage=new ArmazenamentoFotosMemoria(), gravar=vi.spyOn(storage,'gravar'), remover=vi.spyOn(storage,'remover')
 const tx={usuario:{findUnique:async()=>({papel:'gestor',profissionalId:null})},servico:{findFirst:async()=>({id:'s'})},servicoFoto:{findMany:async()=>[{ordem:1},{ordem:2},{ordem:3}]}}
 vi.doMock('@/lib/db',()=>({db:{}}))
 vi.doMock('@/shared/serializable-retry/with-serializable-tx',()=>({withSerializableTx:async(_:unknown,fn:(tx:unknown)=>unknown)=>fn(tx)}))
 const {adicionarFoto}=await import('@/modules/catalogo/infrastructure/PrismaFotosV3')
 const bytes=await sharp({create:{width:20,height:25,channels:3,background:'red'}}).png().toBuffer()
 await expect(adicionarFoto({salonId:'salon',userId:'gestora',role:'gestor',profissionalId:null},'s','true',bytes,storage)).rejects.toMatchObject({code:'LIMITE_FOTOS'})
 expect(gravar).toHaveBeenCalledOnce()
 const caminho=gravar.mock.calls[0][0]
 expect(caminho).toMatch(/^salons\/salon\/servicos\/s\/[^/]+\.webp$/)
 expect(remover).toHaveBeenCalledWith(caminho)
 expect(await storage.url(caminho)).toBeNull()
})
it('não permite alterar o conteúdo armazenado através do buffer original',async()=>{
 const storage=new ArmazenamentoFotosMemoria(), bytes=Buffer.from('original')
 await storage.gravar('foto',bytes);bytes.fill(0)
 expect(await storage.url('foto')).toBe('data:image/webp;base64,b3JpZ2luYWw=')
})
