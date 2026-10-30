import { z } from 'zod'
import { ValidationError } from '@/shared/errors/domain-errors'
import { validarData } from '../queries/balcao'
import type { EsperaInput, EsperaRepository } from '../ports/ListaEspera'
export function validarEntradaEspera(input:unknown):EsperaInput{
 const parsed=z.object({servicoId:z.string().min(1),profissionalId:z.string().min(1).optional(),clienteNome:z.string().trim().min(1).max(100),clienteTelefone:z.string().transform(s=>s.replace(/\D/g,'')).pipe(z.string().regex(/^\d{10,13}$/)),data:z.string(),periodo:z.enum(['qualquer','manha','tarde']),origem:z.enum(['instagram','indicacao','google','passou_na_frente','outro']).optional()}).strict().safeParse(input)
 if(!parsed.success) throw new ValidationError('Entrada na lista inválida')
 validarData(parsed.data.data)
 return parsed.data
}
export class EntrarListaEsperaUseCase {
 constructor(private readonly repo:EsperaRepository,private readonly clock=()=>new Date()){}
 execute(salonId:string,input:unknown){const data=validarEntradaEspera(input);return this.repo.run(async tx=>{if(!(await tx.regras(salonId)).ativa) throw new ValidationError('Lista de espera desativada');return tx.entrar(salonId,data,this.clock())})}
}
export class ProcessarVagaListaEsperaUseCase {
 constructor(private readonly repo:EsperaRepository,private readonly clock=()=>new Date()){}
 execute(salonId:string){return this.repo.run(async tx=>{
  const now=this.clock(),rules=await tx.regras(salonId)
  if(!rules.ativa) return 0
  const rows=(await tx.listarPendentes(salonId)).sort((a,b)=>a.posicao-b.posicao||a.id.localeCompare(b.id)),active=new Set<string>()
  const key=(r:typeof rows[number])=>JSON.stringify([r.data,r.servicoId])
  for(const r of rows.filter(r=>r.status==='avisada')) {
   if(r.expiraEm&&r.expiraEm<=now){await tx.atualizar(r.id,{status:'expirou'});r.status='expirou'}else active.add(key(r))
  }
  let total=0
  for(const item of rows.filter(r=>r.status==='aguardando')){
   if(active.has(key(item))) continue
   const horarios=await tx.horarios(salonId,item,now)
   const h=horarios.find(h=>{const min=Number(h.inicio.slice(11,13))*60+Number(h.inicio.slice(14,16));return item.periodo==='qualquer'||(item.periodo==='manha'?min<720:min>=720)})
   if(!h) continue
   const change={status:'avisada',avisadaEm:now,expiraEm:new Date(now.getTime()+30*60000),reservadoAte:new Date(now.getTime()+30*60000),ofertaToken:crypto.randomUUID(),inicioOferta:h.inicio,profissionalOfertaId:h.profissionalId,duracaoOfertaMin:h.duracaoMin??30}
   await tx.atualizar(item.id,change);Object.assign(item,change)
   await tx.avisar(item,h,now);active.add(key(item));total++
  }
  return total
 })}
}

export class LiberarOfertaEsperaUseCase {
 constructor(private readonly repo:EsperaRepository,private readonly clock=()=>new Date()){}
 execute(salonId:string,id?:string,token?:string){
  if(!id&&!token) throw new ValidationError('Informe ofertaToken')
  return this.repo.run(tx=>tx.liberar(salonId,id,token,this.clock()))
 }
}
