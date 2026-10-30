import type { IUnitOfWork } from '@/shared/application/ports/IUnitOfWork'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import type { AdicionalDTO,AdicionalInput,CatalogoId,CatalogoSuccess,CatalogoTx,DesvincularUpsellInput,ProfissionalDTO,ProfissionalInput,ReguaDTO,ReguaInput,ReguasDTO,RemoverReguaInput,ServicoDTO,ServicoInput,ServicosProfissionalDTO,UpsellInput } from './CatalogoContracts'
export interface ICatalogoRepository {
  unitOfWork?(ctx: TenantRequestContext): IUnitOfWork<CatalogoTx>
  listarProfissionais(ctx: TenantRequestContext,incluirInativos?:boolean): Promise<ProfissionalDTO[]>
  criarProfissional(ctx: TenantRequestContext, input: ProfissionalInput): Promise<ProfissionalDTO>
  atualizarProfissional(ctx: TenantRequestContext, input: ProfissionalInput): Promise<ProfissionalDTO>
  removerProfissional(ctx: TenantRequestContext, input: CatalogoId): Promise<CatalogoSuccess>
  listarServicos(ctx: TenantRequestContext,incluirInativos?:boolean): Promise<ServicoDTO[]>
  criarServico(ctx: TenantRequestContext, input: ServicoInput): Promise<ServicoDTO>
  atualizarServico(ctx: TenantRequestContext, input: ServicoInput): Promise<ServicoDTO>
  removerServico(ctx: TenantRequestContext, input: CatalogoId): Promise<CatalogoSuccess>
  listarAdicionais(ctx: TenantRequestContext): Promise<AdicionalDTO[]>
  criarAdicional(ctx: TenantRequestContext, input: AdicionalInput): Promise<AdicionalDTO>
  atualizarAdicional(ctx: TenantRequestContext, input: AdicionalInput): Promise<AdicionalDTO>
  removerAdicional(ctx: TenantRequestContext, input: CatalogoId): Promise<CatalogoSuccess>
  listarReguas(ctx: TenantRequestContext): Promise<ReguasDTO>
  criarRegua(ctx: TenantRequestContext, input: ReguaInput): Promise<ReguaDTO>
  atualizarRegua(ctx: TenantRequestContext, input: ReguaInput): Promise<ReguaDTO>
  removerRegua(ctx: TenantRequestContext, input: RemoverReguaInput): Promise<CatalogoSuccess>
  vincularUpsell(ctx: TenantRequestContext, input: UpsellInput): Promise<AdicionalDTO>
  desvincularUpsell(ctx: TenantRequestContext, input: DesvincularUpsellInput): Promise<CatalogoSuccess>
  listarReguasServico(ctx: TenantRequestContext, input: CatalogoId): Promise<ReguaDTO[]>
  listarServicosProfissional(ctx: TenantRequestContext): Promise<ServicosProfissionalDTO>
}
