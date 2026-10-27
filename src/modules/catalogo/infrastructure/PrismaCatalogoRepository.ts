import { db } from '@/lib/db'
import { NotFoundError } from '@/shared/errors/domain-errors'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import type { AdicionalDTO,AdicionalInput,CatalogoId,CatalogoSuccess,DesvincularUpsellInput,ProfissionalDTO,ProfissionalInput,ReguaDTO,ReguaInput,ReguasDTO,RemoverReguaInput,ServicoDTO,ServicoInput,ServicosProfissionalDTO,UpsellInput } from '../application/ports/CatalogoContracts'
import type { ICatalogoRepository } from '../application/ports/ICatalogoRepository'
import { adicionais_DELETE,adicionais_GET,adicionais_POST,adicionais_PUT } from './actions/adicionais'
import { profissionais_DELETE,profissionais_GET,profissionais_POST,profissionais_PUT } from './actions/profissionais'
import { reguas_DELETE,reguas_GET,reguas_POST,reguas_PUT } from './actions/reguas'
import { reguasServico_GET } from './actions/reguasServico'
import { servicos_DELETE,servicos_GET,servicos_POST,servicos_PUT } from './actions/servicos'
import { servicosProfissional_GET } from './actions/servicosProfissional'
import { upsell_DELETE,upsell_POST } from './actions/upsell'
export class PrismaCatalogoRepository implements ICatalogoRepository {
  async listarProfissionais(ctx: TenantRequestContext): Promise<ProfissionalDTO[]> {
    if (!ctx.salonId) throw new NotFoundError('Salão ausente')
    return profissionais_GET(ctx, db)
  }
  async criarProfissional(ctx: TenantRequestContext, input: ProfissionalInput): Promise<ProfissionalDTO> {
    if (!ctx.salonId) throw new NotFoundError('Salão ausente')
    return withSerializableTx(db, tx => profissionais_POST(ctx, input, tx))
  }
  async atualizarProfissional(ctx: TenantRequestContext, input: ProfissionalInput): Promise<ProfissionalDTO> {
    if (!ctx.salonId) throw new NotFoundError('Salão ausente')
    return withSerializableTx(db, tx => profissionais_PUT(ctx, input, tx))
  }
  async removerProfissional(ctx: TenantRequestContext, input: CatalogoId): Promise<CatalogoSuccess> {
    if (!ctx.salonId) throw new NotFoundError('Salão ausente')
    return withSerializableTx(db, tx => profissionais_DELETE(ctx, input, tx))
  }
  async listarServicos(ctx: TenantRequestContext): Promise<ServicoDTO[]> {
    if (!ctx.salonId) throw new NotFoundError('Salão ausente')
    return servicos_GET(ctx, db)
  }
  async criarServico(ctx: TenantRequestContext, input: ServicoInput): Promise<ServicoDTO> {
    if (!ctx.salonId) throw new NotFoundError('Salão ausente')
    return withSerializableTx(db, tx => servicos_POST(ctx, input, tx))
  }
  async atualizarServico(ctx: TenantRequestContext, input: ServicoInput): Promise<ServicoDTO> {
    if (!ctx.salonId) throw new NotFoundError('Salão ausente')
    return withSerializableTx(db, tx => servicos_PUT(ctx, input, tx))
  }
  async removerServico(ctx: TenantRequestContext, input: CatalogoId): Promise<CatalogoSuccess> {
    if (!ctx.salonId) throw new NotFoundError('Salão ausente')
    return withSerializableTx(db, tx => servicos_DELETE(ctx, input, tx))
  }
  async listarAdicionais(ctx: TenantRequestContext): Promise<AdicionalDTO[]> {
    if (!ctx.salonId) throw new NotFoundError('Salão ausente')
    return adicionais_GET(ctx, db)
  }
  async criarAdicional(ctx: TenantRequestContext, input: AdicionalInput): Promise<AdicionalDTO> {
    if (!ctx.salonId) throw new NotFoundError('Salão ausente')
    return withSerializableTx(db, tx => adicionais_POST(ctx, input, tx))
  }
  async atualizarAdicional(ctx: TenantRequestContext, input: AdicionalInput): Promise<AdicionalDTO> {
    if (!ctx.salonId) throw new NotFoundError('Salão ausente')
    return withSerializableTx(db, tx => adicionais_PUT(ctx, input, tx))
  }
  async removerAdicional(ctx: TenantRequestContext, input: CatalogoId): Promise<CatalogoSuccess> {
    if (!ctx.salonId) throw new NotFoundError('Salão ausente')
    return withSerializableTx(db, tx => adicionais_DELETE(ctx, input, tx))
  }
  async listarReguas(ctx: TenantRequestContext): Promise<ReguasDTO> {
    if (!ctx.salonId) throw new NotFoundError('Salão ausente')
    return reguas_GET(ctx, db)
  }
  async criarRegua(ctx: TenantRequestContext, input: ReguaInput): Promise<ReguaDTO> {
    if (!ctx.salonId) throw new NotFoundError('Salão ausente')
    return withSerializableTx(db, tx => reguas_POST(ctx, input, tx))
  }
  async atualizarRegua(ctx: TenantRequestContext, input: ReguaInput): Promise<ReguaDTO> {
    if (!ctx.salonId) throw new NotFoundError('Salão ausente')
    return withSerializableTx(db, tx => reguas_PUT(ctx, input, tx))
  }
  async removerRegua(ctx: TenantRequestContext, input: RemoverReguaInput): Promise<CatalogoSuccess> {
    if (!ctx.salonId) throw new NotFoundError('Salão ausente')
    return withSerializableTx(db, tx => reguas_DELETE(ctx, input, tx))
  }
  async vincularUpsell(ctx: TenantRequestContext, input: UpsellInput): Promise<AdicionalDTO> {
    if (!ctx.salonId) throw new NotFoundError('Salão ausente')
    return withSerializableTx(db, tx => upsell_POST(ctx, input, tx))
  }
  async desvincularUpsell(ctx: TenantRequestContext, input: DesvincularUpsellInput): Promise<CatalogoSuccess> {
    if (!ctx.salonId) throw new NotFoundError('Salão ausente')
    return withSerializableTx(db, tx => upsell_DELETE(ctx, input, tx))
  }
  async listarReguasServico(ctx: TenantRequestContext, input: CatalogoId): Promise<ReguaDTO[]> {
    if (!ctx.salonId) throw new NotFoundError('Salão ausente')
    return reguasServico_GET(ctx, input, db)
  }
  async listarServicosProfissional(ctx: TenantRequestContext): Promise<ServicosProfissionalDTO> {
    if (!ctx.salonId) throw new NotFoundError('Salão ausente')
    return servicosProfissional_GET(ctx, db)
  }
}
