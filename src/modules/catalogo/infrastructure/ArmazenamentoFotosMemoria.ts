import type { ArmazenamentoDeFotos } from '../application/ports/ArmazenamentoDeFotos'
export class ArmazenamentoFotosMemoria implements ArmazenamentoDeFotos {
 private readonly arquivos=new Map<string,Uint8Array>()
 async gravar(caminho:string,bytes:Uint8Array){this.arquivos.set(caminho,Uint8Array.from(bytes))}
 async url(caminho:string){const bytes=this.arquivos.get(caminho);return bytes ? `data:image/webp;base64,${Buffer.from(bytes).toString('base64')}` : null}
 async remover(caminho:string){this.arquivos.delete(caminho)}
}
export const fotosMemoria=new ArmazenamentoFotosMemoria()
