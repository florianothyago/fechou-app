import { redirect, notFound } from 'next/navigation'
import { destinoLinkProfissional } from '@/modules/catalogo'
export default async function LinkProfissional({params}:{params:Promise<{slug:string;apelido:string}>}){
 const {slug,apelido}=await params
 const destino=await destinoLinkProfissional(slug,apelido)
 if(!destino) notFound()
 redirect(destino)
}
