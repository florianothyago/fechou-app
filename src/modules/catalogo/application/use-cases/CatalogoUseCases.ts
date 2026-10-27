import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { requireRole } from '@/shared/http/tenant-context'
import { validateCatalogCommand } from '../../domain/CatalogPolicy'
import type { AdicionalDTO,AdicionalInput,CatalogoId,CatalogoSuccess,DesvincularUpsellInput,ProfissionalDTO,ProfissionalInput,ReguaDTO,ReguaInput,ReguasDTO,RemoverReguaInput,ServicoDTO,ServicoInput,ServicosProfissionalDTO,UpsellInput } from '../ports/CatalogoContracts'
import type { ICatalogoRepository } from '../ports/ICatalogoRepository'
export class CatalogoUseCases {
  constructor(private readonly repo: ICatalogoRepository) {}
  listarProfissionais(ctx: TenantRequestContext): Promise<ProfissionalDTO[]> {
    requireRole(ctx, ['gestor'])
    return this.repo.listarProfissionais(ctx)
  }
  criarProfissional(ctx: TenantRequestContext, input: ProfissionalInput): Promise<ProfissionalDTO> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('profissionais', 'create', input)
    return this.repo.criarProfissional(ctx, input)
  }
  atualizarProfissional(ctx: TenantRequestContext, input: ProfissionalInput): Promise<ProfissionalDTO> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('profissionais', 'update', input)
    return this.repo.atualizarProfissional(ctx, input)
  }
  removerProfissional(ctx: TenantRequestContext, input: CatalogoId): Promise<CatalogoSuccess> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('profissionais', 'remove', input)
    return this.repo.removerProfissional(ctx, input)
  }
  listarServicos(ctx: TenantRequestContext): Promise<ServicoDTO[]> {
    requireRole(ctx, ['gestor'])
    return this.repo.listarServicos(ctx)
  }
  criarServico(ctx: TenantRequestContext, input: ServicoInput): Promise<ServicoDTO> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('servicos', 'create', input)
    return this.repo.criarServico(ctx, input)
  }
  atualizarServico(ctx: TenantRequestContext, input: ServicoInput): Promise<ServicoDTO> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('servicos', 'update', input)
    return this.repo.atualizarServico(ctx, input)
  }
  removerServico(ctx: TenantRequestContext, input: CatalogoId): Promise<CatalogoSuccess> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('servicos', 'remove', input)
    return this.repo.removerServico(ctx, input)
  }
  listarAdicionais(ctx: TenantRequestContext): Promise<AdicionalDTO[]> {
    requireRole(ctx, ['gestor'])
    return this.repo.listarAdicionais(ctx)
  }
  criarAdicional(ctx: TenantRequestContext, input: AdicionalInput): Promise<AdicionalDTO> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('adicionais', 'create', input)
    return this.repo.criarAdicional(ctx, input)
  }
  atualizarAdicional(ctx: TenantRequestContext, input: AdicionalInput): Promise<AdicionalDTO> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('adicionais', 'update', input)
    return this.repo.atualizarAdicional(ctx, input)
  }
  removerAdicional(ctx: TenantRequestContext, input: CatalogoId): Promise<CatalogoSuccess> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('adicionais', 'remove', input)
    return this.repo.removerAdicional(ctx, input)
  }
  listarReguas(ctx: TenantRequestContext): Promise<ReguasDTO> {
    requireRole(ctx, ['gestor'])
    return this.repo.listarReguas(ctx)
  }
  criarRegua(ctx: TenantRequestContext, input: ReguaInput): Promise<ReguaDTO> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('reguas', 'create', input)
    return this.repo.criarRegua(ctx, input)
  }
  atualizarRegua(ctx: TenantRequestContext, input: ReguaInput): Promise<ReguaDTO> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('reguas', 'update', input)
    return this.repo.atualizarRegua(ctx, input)
  }
  removerRegua(ctx: TenantRequestContext, input: RemoverReguaInput): Promise<CatalogoSuccess> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('reguas', 'remove', input)
    return this.repo.removerRegua(ctx, input)
  }
  vincularUpsell(ctx: TenantRequestContext, input: UpsellInput): Promise<AdicionalDTO> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('upsell', 'create', input)
    return this.repo.vincularUpsell(ctx, input)
  }
  desvincularUpsell(ctx: TenantRequestContext, input: DesvincularUpsellInput): Promise<CatalogoSuccess> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('upsell', 'remove', input)
    return this.repo.desvincularUpsell(ctx, input)
  }
  listarReguasServico(ctx: TenantRequestContext, input: CatalogoId): Promise<ReguaDTO[]> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('reguasServico', 'read', input)
    return this.repo.listarReguasServico(ctx, input)
  }
  listarServicosProfissional(ctx: TenantRequestContext): Promise<ServicosProfissionalDTO> {
    requireRole(ctx, ['profissional'])
    return this.repo.listarServicosProfissional(ctx)
  }
}
