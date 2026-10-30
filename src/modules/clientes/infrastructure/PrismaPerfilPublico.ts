import { createHash, createHmac, randomInt } from 'node:crypto'
import { db } from '@/lib/db'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import { customerGrant, customerIdentity, personalLinkIdentity, personalLinkToken } from '@/shared/http/public-booking'
import { ForbiddenError, NotFoundError } from '@/shared/errors/domain-errors'
import type { PerfilRepository, PerfilTokens, PerfilTx } from '../application/ports/PerfilPublico'
export const perfilTokens:PerfilTokens={
 codigo:()=>String(randomInt(0,1000000)).padStart(6,'0'),
 hash:(code,salonId,telefone)=>{
  const secret=process.env.JWT_SECRET
  if(!secret||secret.length<32) throw new Error('JWT_SECRET deve conter ao menos 32 caracteres')
  return createHmac('sha256',secret).update(JSON.stringify([salonId,telefone,code])).digest('hex')
 },
 hashLink:token=>createHash('sha256').update(token).digest('hex'),grant:customerGrant,identity:customerIdentity,personalToken:personalLinkToken,personalIdentity:personalLinkIdentity,
}
export class PrismaPerfilPublico implements PerfilRepository {
 async salonId(slug:string){const s=await db.salon.findUnique({where:{slug},select:{id:true}});if(!s) throw new NotFoundError('Salão não encontrado');return s.id}
 run<T>(fn:(tx:PerfilTx)=>Promise<T>):Promise<T> {return withSerializableTx(db,tx=>fn({
 ultima:(salonId,telefone)=>tx.verificacaoTelefone.findFirst({where:{salonId,telefone},orderBy:[{criadoEm:'desc'},{id:'desc'}]}),
 tentar:async(id,consumidoEm)=>{await tx.verificacaoTelefone.update({where:{id},data:{tentativas:{increment:1},...(consumidoEm?{consumidoEm}:{})}})},
 cliente:(salonId,telefone)=>tx.cliente.findFirst({where:{salonId,telefone,ativo:true},select:{id:true,nome:true}}),
 recentes:(salonId,telefone,desde)=>tx.verificacaoTelefone.count({where:{salonId,telefone,criadoEm:{gt:desde}}}),
 invalidar:async(salonId,telefone,now)=>{await tx.verificacaoTelefone.updateMany({where:{salonId,telefone,consumidoEm:null},data:{consumidoEm:now}})},
 criarVerificacao:async(salonId,telefone,codigoHash,expiraEm)=>(await tx.verificacaoTelefone.create({data:{salonId,telefone,codigoHash,expiraEm}})).id,
 // Fila de teste não elegível ao worker real; M7 conecta o canal autorizado.
 prepararCodigo:async(salonId,clienteId,telefone,codigo,id)=>{await tx.mensagemDisparo.create({data:{salonId,clienteId,tipo:'VERIFICACAO_TELEFONE',canal:'WHATSAPP_LINK',telefoneDestino:telefone,conteudo:`Seu código Fechou: ${codigo}. Válido por 10 minutos.`,waMeUrl:'',status:'PREPARADA_TESTE',chaveIdempotencia:`verificacao:${id}`,nextAttemptAt:null}})},
 salvarPerfil:async({salonId,clienteId},perfil,now)=>{
  const c=await tx.cliente.findFirst({where:{id:clienteId,salonId,ativo:true},select:{id:true}})
  if(!c) throw new ForbiddenError()
  await tx.cliente.update({where:{id:clienteId,salonId},data:{...(perfil.email!==undefined?{email:perfil.email}:{}),...(perfil.aniversario!==undefined?{aniversarioDia:perfil.aniversario?.dia??null,aniversarioMes:perfil.aniversario?.mes??null}:{})}})
  if(perfil.cuidados!==undefined){
   await tx.clienteCuidado.updateMany({where:{salonId,clienteId,removidoEm:null},data:{removidoEm:now}})
   if(perfil.cuidados.length) await tx.clienteCuidado.createMany({data:perfil.cuidados.map(c=>({...c,salonId,clienteId,consentimentoEm:now,consentimentoOrigem:'link'}))})
  }
 },
 link:async(tokenHash,{salonId,clienteId},now)=>{
  const l=await tx.linkPessoalCliente.findFirst({where:{tokenHash,salonId,clienteId,revogadoEm:null,expiraEm:{gt:now},cliente:{salonId,ativo:true}},include:{cliente:{select:{nome:true}},salon:{select:{slug:true}},agendamentoOrigem:{include:{adicionais:{where:{adicional:{salonId,ativo:true}},select:{adicionalId:true}},servico:{select:{ativo:true,salonId:true}},profissional:{select:{ativo:true,salonId:true}}}}}})
  if(!l) return null
  const a=l.agendamentoOrigem
  return {id:l.id,salonId:l.salonId,clienteId:l.clienteId,nome:l.cliente.nome,slug:l.salon.slug,agendamento:a?{clienteId:a.clienteId,salonId:a.salonId,servicoId:a.servicoId,servicoAtivo:a.servico.ativo,servicoSalonId:a.servico.salonId,profissionalId:a.profissional.ativo&&a.profissional.salonId===salonId?a.profissionalId:null,adicionais:a.adicionais.map(x=>x.adicionalId)}:null}
 },
 usarLink:async(id,now)=>{await tx.linkPessoalCliente.update({where:{id},data:{ultimoUsoEm:now}})},
 criarLink:async({salonId,clienteId},agendamentoId,tokenHash,expiraEm)=>{
  const a=await tx.agendamento.findFirst({where:{id:agendamentoId,salonId,clienteId,cliente:{salonId,ativo:true}},select:{id:true}})
  if(!a) throw new NotFoundError()
  await tx.linkPessoalCliente.create({data:{salonId,clienteId,agendamentoOrigemId:a.id,tokenHash,expiraEm}})
 },
 }))}
}
