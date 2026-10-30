import type { IUnitOfWork } from '@/shared/application/ports/IUnitOfWork'
import type { PerfilPublico, VerificacaoTx } from '../perfil-publico'
export type ClienteIdentity={salonId:string;clienteId:string}
export type LinkPessoal={id:string;salonId:string;clienteId:string;nome:string;slug:string;agendamento:{clienteId:string;salonId:string;servicoId:string;servicoAtivo:boolean;servicoSalonId:string;profissionalId:string|null;adicionais:string[]}|null}
export interface PerfilTx extends VerificacaoTx {
 recentes(salonId:string,telefone:string,desde:Date):Promise<number>
 invalidar(salonId:string,telefone:string,now:Date):Promise<void>
 criarVerificacao(salonId:string,telefone:string,codigoHash:string,expiraEm:Date):Promise<string>
 prepararCodigo(salonId:string,clienteId:string,telefone:string,codigo:string,verificacaoId:string):Promise<void>
 salvarPerfil(identity:ClienteIdentity,perfil:PerfilPublico,now:Date):Promise<void>
 link(tokenHash:string,identity:ClienteIdentity,now:Date):Promise<LinkPessoal|null>
 usarLink(id:string,now:Date):Promise<void>
 criarLink(identity:ClienteIdentity,agendamentoId:string,hash:string,expiraEm:Date):Promise<void>
}
export interface PerfilRepository extends IUnitOfWork<PerfilTx> {salonId(slug:string):Promise<string>}
export interface PerfilTokens {
 codigo():string
 hash(code:string,salonId:string,telefone:string):string
 hashLink(token:string):string
 grant(salonId:string,clienteId:string):Promise<string>
 identity(token:string):Promise<ClienteIdentity>
 personalToken(salonId:string,clienteId:string):Promise<string>
 personalIdentity(token:string):Promise<ClienteIdentity>
}
