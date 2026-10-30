import { db } from '@/lib/db'
export async function destinoLinkProfissional(slug:string,apelido:string){
 const p=await db.profissional.findFirst({where:{apelido,ativo:true,salon:{slug}},select:{id:true,salon:{select:{slug:true}}}})
 return p?`/${p.salon.slug}/agendar?profissional=${encodeURIComponent(p.id)}`:null
}
