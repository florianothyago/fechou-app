import { ConflictError, NotFoundError, ValidationError } from '@/shared/errors/domain-errors'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { requireRole } from '@/shared/http/tenant-context'
import {
  prepareExtraUpdate,
  prepareExtraWrite,
  prepareProfessionalUpdate,
  prepareProfessionalWrite,
  prepareRuleUpdate,
  prepareRuleWrite,
  prepareServiceUpdate,
  prepareServiceWrite,
  validateCatalogCommand,
} from '../../domain/CatalogPolicy'
import type { AdicionalDTO,AdicionalInput,CatalogoId,CatalogoSuccess,DesvincularUpsellInput,ProfissionalDTO,ProfissionalInput,ReguaDTO,ReguaInput,ReguasDTO,RemoverReguaInput,RuleTarget,ServicoDTO,ServicoInput,ServicosProfissionalDTO,UpsellInput } from '../ports/CatalogoContracts'
import type { ICatalogoRepository } from '../ports/ICatalogoRepository'
export class CatalogoUseCases {
  constructor(private readonly repo: ICatalogoRepository) {}
  listarProfissionais(ctx: TenantRequestContext,incluirInativos=false): Promise<ProfissionalDTO[]> {
    requireRole(ctx, ['gestor'])
    return this.repo.listarProfissionais(ctx,incluirInativos)
  }
  criarProfissional(ctx: TenantRequestContext, input: ProfissionalInput): Promise<ProfissionalDTO> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('profissionais', 'create', input)
    if (typeof this.repo.unitOfWork === 'function') {
      const write = prepareProfessionalWrite(input)
      return this.repo.unitOfWork(ctx).run(tx => tx.insertProfessional(write))
    }
    return this.repo.criarProfissional(ctx, input)
  }
  atualizarProfissional(ctx: TenantRequestContext, input: ProfissionalInput): Promise<ProfissionalDTO> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('profissionais', 'update', input)
    if (typeof this.repo.unitOfWork === 'function') {
      const write = prepareProfessionalUpdate(input)
      return this.repo.unitOfWork(ctx).run(async tx => {
        const existing = await tx.professional(input.id!)
        if (!existing) throw new NotFoundError('Profissional nao encontrado')
        return tx.updateProfessional(input.id!, write)
      })
    }
    return this.repo.atualizarProfissional(ctx, input)
  }
  removerProfissional(ctx: TenantRequestContext, input: CatalogoId): Promise<CatalogoSuccess> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('profissionais', 'remove', input)
    if (typeof this.repo.unitOfWork === 'function') {
      return this.repo.unitOfWork(ctx).run(async tx => {
        const existing = await tx.professional(input.id)
        if (!existing) throw new NotFoundError('Profissional nao encontrado')
        const pendentes = await tx.pendingByProfessional(input.id)
        if (pendentes > 0) {
          throw new ValidationError(`Profissional tem ${pendentes} agendamento(s) pendente(s)`)
        }
        await tx.deactivateProfessional(input.id)
        return { ok: true }
      })
    }
    return this.repo.removerProfissional(ctx, input)
  }
  listarServicos(ctx: TenantRequestContext,incluirInativos=false): Promise<ServicoDTO[]> {
    requireRole(ctx, ['gestor'])
    return this.repo.listarServicos(ctx,incluirInativos)
  }
  criarServico(ctx: TenantRequestContext, input: ServicoInput): Promise<ServicoDTO> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('servicos', 'create', input)
    if (typeof this.repo.unitOfWork === 'function') {
      const write = prepareServiceWrite(input)
      return this.repo.unitOfWork(ctx).run(tx => tx.insertService(write))
    }
    return this.repo.criarServico(ctx, input)
  }
  atualizarServico(ctx: TenantRequestContext, input: ServicoInput): Promise<ServicoDTO> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('servicos', 'update', input)
    if (typeof this.repo.unitOfWork === 'function') {
      const write = prepareServiceUpdate(input)
      return this.repo.unitOfWork(ctx).run(async tx => {
        const existing = await tx.service(input.id!)
        if (!existing) throw new NotFoundError('Servico nao encontrado')
        return tx.updateService(input.id!, write)
      })
    }
    return this.repo.atualizarServico(ctx, input)
  }
  removerServico(ctx: TenantRequestContext, input: CatalogoId): Promise<CatalogoSuccess> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('servicos', 'remove', input)
    if (typeof this.repo.unitOfWork === 'function') {
      return this.repo.unitOfWork(ctx).run(async tx => {
        const existing = await tx.service(input.id)
        if (!existing) throw new NotFoundError('Servico nao encontrado')
        const pendentes = await tx.pendingByService(input.id)
        if (pendentes > 0) {
          throw new ValidationError(`Servico tem ${pendentes} agendamento(s) pendente(s)`)
        }
        await tx.deactivateService(input.id)
        return { ok: true }
      })
    }
    return this.repo.removerServico(ctx, input)
  }
  listarAdicionais(ctx: TenantRequestContext): Promise<AdicionalDTO[]> {
    requireRole(ctx, ['gestor'])
    return this.repo.listarAdicionais(ctx)
  }
  criarAdicional(ctx: TenantRequestContext, input: AdicionalInput): Promise<AdicionalDTO> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('adicionais', 'create', input)
    if (typeof this.repo.unitOfWork === 'function') {
      const write = prepareExtraWrite(input)
      return this.repo.unitOfWork(ctx).run(tx => tx.insertExtra(write))
    }
    return this.repo.criarAdicional(ctx, input)
  }
  atualizarAdicional(ctx: TenantRequestContext, input: AdicionalInput): Promise<AdicionalDTO> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('adicionais', 'update', input)
    if (typeof this.repo.unitOfWork === 'function') {
      const write = prepareExtraUpdate(input)
      return this.repo.unitOfWork(ctx).run(async tx => {
        const existing = await tx.extra(input.id!)
        if (!existing) throw new NotFoundError('Adicional nao encontrado')
        return tx.updateExtra(input.id!, write)
      })
    }
    return this.repo.atualizarAdicional(ctx, input)
  }
  removerAdicional(ctx: TenantRequestContext, input: CatalogoId): Promise<CatalogoSuccess> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('adicionais', 'remove', input)
    if (typeof this.repo.unitOfWork === 'function') {
      return this.repo.unitOfWork(ctx).run(async tx => {
        const existing = await tx.extra(input.id)
        if (!existing) throw new NotFoundError('Adicional nao encontrado')
        await tx.deactivateExtra(input.id)
        return { ok: true }
      })
    }
    return this.repo.removerAdicional(ctx, input)
  }
  listarReguas(ctx: TenantRequestContext): Promise<ReguasDTO> {
    requireRole(ctx, ['gestor'])
    return this.repo.listarReguas(ctx)
  }
  criarRegua(ctx: TenantRequestContext, input: ReguaInput): Promise<ReguaDTO> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('reguas', 'create', input)
    if (typeof this.repo.unitOfWork === 'function') {
      const target: RuleTarget = {
        tipo: input.tipo === 'adicional' ? 'adicional' : 'servico',
        id: input.tipoId??'',
      }
      const write = prepareRuleWrite(input)
      return this.repo.unitOfWork(ctx).run(async tx => {
        if (target.tipo === 'servico') {
          const parent = target.id?await tx.service(target.id):{nome:''}
          if (!parent) throw new NotFoundError('Servico nao encontrado')
          const created = await tx.insertRule(target, write)
          if(input.servicoIds!==undefined) await tx.setRuleServices?.(created.id,input.servicoIds)
          return { ...created, tipo: 'servico', tipoNome: parent.nome }
        }
        const parent = await tx.extra(target.id)
        if (!parent) throw new NotFoundError('Adicional nao encontrado')
        const created = await tx.insertRule(target, write)
        return { ...created, tipo: 'adicional', tipoNome: parent.nome }
      })
    }
    return this.repo.criarRegua(ctx, input)
  }
  atualizarRegua(ctx: TenantRequestContext, input: ReguaInput): Promise<ReguaDTO> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('reguas', 'update', input)
    if (typeof this.repo.unitOfWork === 'function') {
      const target: RuleTarget = {
        tipo: input.tipo === 'adicional' ? 'adicional' : 'servico',
        id: input.id!,
      }
      const write = prepareRuleUpdate(input)
      return this.repo.unitOfWork(ctx).run(async tx => {
        const existing = await tx.rule(target, input.id!)
        if (!existing) throw new NotFoundError('Regua nao encontrada')
        if(target.tipo==='servico'&&input.servicoIds!==undefined) await tx.setRuleServices?.(input.id!,input.servicoIds)
        return tx.updateRule(target, input.id!, write)
      })
    }
    return this.repo.atualizarRegua(ctx, input)
  }
  removerRegua(ctx: TenantRequestContext, input: RemoverReguaInput): Promise<CatalogoSuccess> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('reguas', 'remove', input)
    if (typeof this.repo.unitOfWork === 'function') {
      const target: RuleTarget = {
        tipo: input.tipo === 'adicional' ? 'adicional' : 'servico',
        id: input.id,
      }
      return this.repo.unitOfWork(ctx).run(async tx => {
        const existing = await tx.rule(target, input.id)
        if (!existing) throw new NotFoundError('Regua nao encontrada')
        await tx.deleteRule(target, input.id)
        return { ok: true }
      })
    }
    return this.repo.removerRegua(ctx, input)
  }
  vincularUpsell(ctx: TenantRequestContext, input: UpsellInput): Promise<AdicionalDTO> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('upsell', 'create', input)
    if (typeof this.repo.unitOfWork === 'function') {
      return this.repo.unitOfWork(ctx).run(async tx => {
        const service = await tx.service(input.servicoId!)
        if (!service || !service.ativo) throw new NotFoundError('Servico nao encontrado')
        if (input.adicionalId) {
          const extra = await tx.extra(input.adicionalId)
          if (!extra || !extra.ativo) throw new NotFoundError('Adicional nao encontrado')
          if (await tx.hasUpsell(input.servicoId!, input.adicionalId)) {
            throw new ConflictError('Upsell ja vinculado a este servico')
          }
          await tx.linkUpsell(input.servicoId!, input.adicionalId)
          return {
            id: extra.id,
            nome: extra.nome,
            preco: extra.preco,
            duracaoMinutos: extra.duracaoMinutos,
            modoComissao: extra.modoComissao,
            valorFixo: extra.valorFixo,
          }
        }
        const write = prepareExtraWrite(input)
        const created = await tx.insertExtra(write)
        await tx.linkUpsell(input.servicoId!, created.id)
        return created
      })
    }
    return this.repo.vincularUpsell(ctx, input)
  }
  desvincularUpsell(ctx: TenantRequestContext, input: DesvincularUpsellInput): Promise<CatalogoSuccess> {
    requireRole(ctx, ['gestor'])
    validateCatalogCommand('upsell', 'remove', input)
    if (typeof this.repo.unitOfWork === 'function') {
      return this.repo.unitOfWork(ctx).run(async tx => {
        const service = await tx.service(input.servicoId)
        if (!service || !service.ativo) throw new NotFoundError('Servico nao encontrado')
        const extra = await tx.extra(input.adicionalId)
        if (!extra) throw new NotFoundError('Adicional nao encontrado')
        await tx.unlinkUpsell(input.servicoId, input.adicionalId)
        return { ok: true }
      })
    }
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
