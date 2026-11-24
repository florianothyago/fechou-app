import { db } from '@/lib/db'
import { assertActiveIdentity } from '@/modules/identidade'
import type { ActiveIdentitySnapshot } from '@/modules/identidade'
import type { IUnitOfWork } from '@/shared/application/ports/IUnitOfWork'
import { NotFoundError } from '@/shared/errors/domain-errors'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import type { Prisma, PrismaClient } from '@prisma/client'
import type { AdicionalDTO,AdicionalInput,CatalogoId,CatalogoSuccess,CatalogoTx,DesvincularUpsellInput,ExtraWrite,ProfessionalWrite,ProfissionalDTO,ProfissionalInput,ReguaDTO,ReguaInput,ReguasDTO,RemoverReguaInput,RuleTarget,RuleWrite,ServiceWrite,ServicoDTO,ServicoInput,ServicosProfissionalDTO,UpsellInput } from '../application/ports/CatalogoContracts'
import type { ICatalogoRepository } from '../application/ports/ICatalogoRepository'
import { adicionais_DELETE,adicionais_GET,adicionais_POST,adicionais_PUT } from './actions/adicionais'
import { profissionais_DELETE,profissionais_GET,profissionais_POST,profissionais_PUT } from './actions/profissionais'
import { reguas_DELETE,reguas_GET,reguas_POST,reguas_PUT } from './actions/reguas'
import { reguasServico_GET } from './actions/reguasServico'
import { servicos_DELETE,servicos_GET,servicos_POST,servicos_PUT } from './actions/servicos'
import { servicosProfissional_GET } from './actions/servicosProfissional'
import { upsell_DELETE,upsell_POST } from './actions/upsell'
export class PrismaCatalogoRepository implements ICatalogoRepository {
  constructor(private readonly client: PrismaClient = db) {}

  private async assertCurrentActor(client: PrismaClient | Prisma.TransactionClient, ctx: TenantRequestContext) {
    const userDelegate = (client as unknown as { usuario?: { findUnique?: PrismaClient['usuario']['findUnique'] } }).usuario
    if (!userDelegate?.findUnique) return
    const user = await userDelegate.findUnique({
      where: { id: ctx.userId, salonId: ctx.salonId },
      select: { id: true, salonId: true, profissionalId: true, papel: true, profissional: { select: { salonId: true, ativo: true } } },
    })
    const snapshot: ActiveIdentitySnapshot | null = user
      ? {
          userId: user.id,
          salonId: user.salonId,
          papel: user.papel,
      profissionalId: user.profissionalId ?? null,
          professionalSalonId: user.profissional?.salonId ?? null,
          professionalActive: user.profissional?.ativo ?? null,
        }
      : null
    assertActiveIdentity(ctx, snapshot)
  }

  unitOfWork(ctx: TenantRequestContext, transaction?: Prisma.TransactionClient): IUnitOfWork<CatalogoTx> {
    if (!ctx.salonId) throw new NotFoundError('Salão ausente')
    return {
      run: <R>(work: (tx: CatalogoTx) => Promise<R>): Promise<R> => {
        const run = async (tx: Prisma.TransactionClient) => {
          await this.assertCurrentActor(tx, ctx)
          const salonId = ctx.salonId
          const port: CatalogoTx = {
            setRuleServices:async(id,ids)=>{
             const rows=await tx.servico.findMany({where:{salonId,ativo:true,id:{in:ids}},select:{id:true}})
             if(rows.length!==ids.length) throw new NotFoundError('Serviço fora do salão ou inativo')
             await tx.reguaServico.deleteMany({where:{salonId,reguaId:id}})
             if(ids.length) await tx.reguaServico.createMany({data:ids.map(servicoId=>({salonId,reguaId:id,servicoId}))})
             await tx.reguaComissao.update({where:{id},data:{salonId,servicoId:null}})
            },
            professional: async (id: string) => {
              const p = await tx.profissional.findFirst({ where: { id, salonId } })
              if (!p) return null
              return {
                id: p.id,
                salonId: p.salonId,
                ativo: p.ativo,
                nome: p.nome,
                tipoVinculo: p.tipoVinculo,
                geraFinanceiro: p.geraFinanceiro,
                aluguelMensal: p.aluguelMensal,
              }
            },
            service: async (id: string) => {
              const s = await tx.servico.findFirst({ where: { id, salonId } })
              if (!s) return null
              return {
                id: s.id,
                salonId: s.salonId,
                ativo: s.ativo,
                nome: s.nome,
                precoBase: s.precoBase,
                duracaoMinutos: s.duracaoMinutos,
              }
            },
            extra: async (id: string) => {
              const a = await tx.adicional.findFirst({ where: { id, salonId } })
              if (!a) return null
              return {
                id: a.id,
                salonId: a.salonId,
                ativo: a.ativo,
                nome: a.nome,
                preco: a.preco,
                duracaoMinutos: a.duracaoMinutos,
                modoComissao: a.modoComissao,
                valorFixo: a.valorFixo,
              }
            },
            rule: async (target: RuleTarget, id: string) => {
              if (target.tipo === 'servico') {
                const r = await tx.reguaComissao.findFirst({ where: { id, OR:[{salonId},{servico:{salonId}}] } })
                if (!r) return null
                return {
                  id: r.id,
                  nome: r.nome,
                  tipo: 'servico',
                  percentualA: r.percentualA,
                  percentualB: r.percentualB,
                  percentualC: r.percentualC,
                }
              }
              const r = await tx.reguaComissaoAdicional.findFirst({ where: { id, adicional: { salonId } } })
              if (!r) return null
              return {
                id: r.id,
                nome: r.nome,
                tipo: 'adicional',
                percentualA: r.percentualA,
                percentualB: r.percentualB,
                percentualC: r.percentualC,
              }
            },
            pendingByProfessional: (id: string) =>
              tx.agendamento.count({ where: { profissionalId: id, salonId, status: 'agendado' } }),
            pendingByService: (id: string) =>
              tx.agendamento.count({ where: { servicoId: id, salonId, status: 'agendado' } }),
            insertProfessional: async (value: ProfessionalWrite) => {
              const p = await tx.profissional.create({
                data: {
                  salonId,
                  ...value,
                  nome: value.nome,
                  tipoVinculo: value.tipoVinculo,
                  geraFinanceiro: value.geraFinanceiro,
                  aluguelMensal: value.aluguelMensal,
                  ativo: value.ativo??true,
                },
              })
              return {
                id: p.id,
                nome: p.nome,
                tipoVinculo: p.tipoVinculo,
                geraFinanceiro: p.geraFinanceiro,
                aluguelMensal: p.aluguelMensal,
              }
            },
            updateProfessional: async (id: string, value: Partial<ProfessionalWrite>) => {
              const p = await tx.profissional.update({ where: { id, salonId }, data: value })
              return {
                id: p.id,
                nome: p.nome,
                tipoVinculo: p.tipoVinculo,
                geraFinanceiro: p.geraFinanceiro,
                aluguelMensal: p.aluguelMensal,
                chavePix: p.chavePix ?? null,
              }
            },
            deactivateProfessional: async (id: string) => {
              await tx.profissional.update({ where: { id, salonId }, data: { ativo: false } })
            },
            insertService: async (value: ServiceWrite) => {
              const s = await tx.servico.create({
                data: {
                  salonId,
                  ...value,
                  nome: value.nome,
                  precoBase: value.precoBase,
                  duracaoMinutos: value.duracaoMinutos,
                  ativo: value.ativo??true,
                },
              })
              return {
                id: s.id,
                nome: s.nome,
                precoBase: s.precoBase,
                duracaoMinutos: s.duracaoMinutos,
              }
            },
            updateService: async (id: string, value: Partial<ServiceWrite>) => {
              const s = await tx.servico.update({ where: { id, salonId }, data: value })
              return {
                id: s.id,
                nome: s.nome,
                precoBase: s.precoBase,
                duracaoMinutos: s.duracaoMinutos,
              }
            },
            deactivateService: async (id: string) => {
              await tx.servico.update({ where: { id, salonId }, data: { ativo: false } })
            },
            insertExtra: async (value: ExtraWrite) => {
              const a = await tx.adicional.create({
                data: {
                  salonId,
                  ...value,
                  nome: value.nome,
                  preco: value.preco,
                  duracaoMinutos: value.duracaoMinutos,
                  modoComissao: value.modoComissao,
                  valorFixo: value.valorFixo,
                  ativo: true,
                },
                include: { reguas: true },
              })
              return {
                id: a.id,
                nome: a.nome,
                preco: a.preco,
                duracaoMinutos: a.duracaoMinutos,
                modoComissao: a.modoComissao,
                valorFixo: a.valorFixo,
              }
            },
            updateExtra: async (id: string, value: Partial<ExtraWrite>) => {
              const a = await tx.adicional.update({ where: { id, salonId }, data: value })
              return {
                id: a.id,
                nome: a.nome,
                preco: a.preco,
                duracaoMinutos: a.duracaoMinutos,
                modoComissao: a.modoComissao,
                valorFixo: a.valorFixo,
              }
            },
            deactivateExtra: async (id: string) => {
              await tx.adicional.update({ where: { id, salonId }, data: { ativo: false } })
            },
            insertRule: async (target: RuleTarget, value: RuleWrite) => {
              if (target.tipo === 'servico') {
                const r = await tx.reguaComissao.create({
                  data: {
                    salonId,servicoId: target.id||null,
                    ...(target.id?{servicos:{create:{salonId,servicoId:target.id}}}:{}),
                    ...value,
                  nome: value.nome,
                    percentualA: value.percentualA,
                    percentualB: value.percentualB,
                    percentualC: value.percentualC,
                  },
                })
                return {
                  id: r.id,
                  nome: r.nome,
                  tipo: 'servico',
                  percentualA: r.percentualA,
                  percentualB: r.percentualB,
                  percentualC: r.percentualC,
                }
              }
              const r = await tx.reguaComissaoAdicional.create({
                data: {
                  adicionalId: target.id,
                  ...value,
                  nome: value.nome,
                  percentualA: value.percentualA,
                  percentualB: value.percentualB,
                  percentualC: value.percentualC,
                },
              })
              return {
                id: r.id,
                nome: r.nome,
                tipo: 'adicional',
                percentualA: r.percentualA,
                percentualB: r.percentualB,
                percentualC: r.percentualC,
              }
            },
            updateRule: async (target: RuleTarget, id: string, value: Partial<RuleWrite>) => {
              if (target.tipo === 'servico') {
                const r = await tx.reguaComissao.update({ where: { id }, data: value })
                return {
                  id: r.id,
                  nome: r.nome,
                  tipo: 'servico',
                  percentualA: r.percentualA,
                  percentualB: r.percentualB,
                  percentualC: r.percentualC,
                }
              }
              const r = await tx.reguaComissaoAdicional.update({ where: { id }, data: value })
              return {
                id: r.id,
                nome: r.nome,
                tipo: 'adicional',
                percentualA: r.percentualA,
                percentualB: r.percentualB,
                percentualC: r.percentualC,
              }
            },
            deleteRule: async (target: RuleTarget, id: string) => {
              if (target.tipo === 'servico') {
                await tx.reguaComissao.delete({ where: { id } })
              } else {
                await tx.reguaComissaoAdicional.delete({ where: { id } })
              }
            },
            hasUpsell: async (servicoId: string, adicionalId: string) =>
              Boolean(
                await tx.servicoAdicional.findUnique({
                  where: { servicoId_adicionalId: { servicoId, adicionalId } },
                }),
              ),
            linkUpsell: async (servicoId: string, adicionalId: string) => {
              await tx.servicoAdicional.create({
                data: { servicoId, adicionalId },
                include: { adicional: true },
              })
            },
            unlinkUpsell: async (servicoId: string, adicionalId: string) => {
              await tx.servicoAdicional.delete({
                where: { servicoId_adicionalId: { servicoId, adicionalId } },
              })
            },
          }
          return work(port)
        }
        return transaction ? run(transaction) : withSerializableTx(this.client, run)
      },
    }
  }

  async listarProfissionais(ctx: TenantRequestContext,incluirInativos=false): Promise<ProfissionalDTO[]> {
    if (!ctx.salonId) throw new NotFoundError('Salão ausente')
    await this.assertCurrentActor(this.client, ctx)
    return profissionais_GET(ctx, this.client,incluirInativos)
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
  async listarServicos(ctx: TenantRequestContext,incluirInativos=false): Promise<ServicoDTO[]> {
    if (!ctx.salonId) throw new NotFoundError('Salão ausente')
    await this.assertCurrentActor(this.client,ctx)
    return servicos_GET(ctx, this.client,incluirInativos)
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
    await this.assertCurrentActor(this.client,ctx)
    return reguas_GET(ctx, this.client)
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
