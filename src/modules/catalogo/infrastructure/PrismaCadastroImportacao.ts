import type { Prisma } from '@prisma/client'
import { assertActiveIdentity } from '@/modules/identidade'
import { NotFoundError } from '@/shared/errors/domain-errors'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import type { CatalogoTx } from '../application/ports/CatalogoContracts'
import { PrismaCatalogoRepository } from './PrismaCatalogoRepository'

const catalogo = new PrismaCatalogoRepository()

export class PrismaCadastroImportacao {
  constructor(private readonly tx: Prisma.TransactionClient, private readonly ctx: TenantRequestContext) {}

  async ler() {
    const { salonId, userId } = this.ctx
    const [salao, gestora] = await Promise.all([
      this.tx.salon.findUnique({
        where: { id: salonId },
        select: { id: true, slug: true, nome: true, horaAbertura: true, horaFechamento: true },
      }),
      this.tx.usuario.findUnique({
        where: { id: userId, salonId },
        select: { id: true, salonId: true, papel: true, profissionalId: true },
      }),
    ])
    if (!salao) throw new NotFoundError('Salão de destino não encontrado.')
    assertActiveIdentity(this.ctx, gestora && {
      userId: gestora.id,
      salonId: gestora.salonId,
      papel: gestora.papel,
      profissionalId: gestora.profissionalId,
      professionalSalonId: null,
      professionalActive: null,
    })

    const [horarios, reguas, servicos, profissionais, adicionais] = await Promise.all([
      this.tx.horarioFuncionamento.findMany({
        where: { salonId }, orderBy: { diaSemana: 'asc' },
        select: { diaSemana: true, abreMin: true, fechaMin: true },
      }),
      this.tx.reguaComissao.findMany({
        where: { OR: [{ salonId }, { salonId: null, servico: { salonId } }] },
        orderBy: { id: 'asc' },
        select: { id: true, nome: true, salonId: true, servicoId: true, percentualA: true, percentualB: true, percentualC: true },
      }),
      this.tx.servico.findMany({
        where: { salonId }, orderBy: { id: 'asc' },
        select: {
          id: true, nome: true, precoBase: true, duracaoMinutos: true, categoria: true, descricaoVitrine: true, ativo: true,
          reguas: { select: { id: true }, orderBy: { id: 'asc' } },
          reguasCompartilhadas: { where: { salonId }, select: { reguaId: true }, orderBy: { reguaId: 'asc' } },
          upsells: { select: { adicionalId: true }, orderBy: { adicionalId: 'asc' } },
        },
      }),
      this.tx.profissional.findMany({
        where: { salonId }, orderBy: { id: 'asc' },
        select: {
          id: true, nome: true, ativo: true, apelido: true, whatsapp: true, especialidade: true,
          tipoVinculo: true, geraFinanceiro: true, aluguelMensal: true, aluguelVencimentoDia: true, chavePix: true,
          regraRepasse: { select: { frequencia: true, diaSemana: true, diasMes: true, hora: true } },
          escalas: { where: { salonId }, select: { diaSemana: true, abreMin: true, fechaMin: true }, orderBy: { diaSemana: 'asc' } },
          servicosHabilitados: { where: { salonId }, select: { servicoId: true }, orderBy: { servicoId: 'asc' } },
        },
      }),
      this.tx.adicional.findMany({
        where: { salonId, ativo: true }, orderBy: { id: 'asc' }, select: { id: true, nome: true },
      }),
    ])
    return { salao, horarios, reguas, servicos, profissionais, adicionais }
  }

  gravar<R>(trabalho: (catalogo: CatalogoTx) => Promise<R>) {
    return catalogo.unitOfWork(this.ctx, this.tx).run(trabalho)
  }

  async vincularRegua(reguaId: string, servicoId: string) {
    await this.tx.reguaServico.create({ data: { salonId: this.ctx.salonId, reguaId, servicoId } })
  }

  async vincularServicos(profissionalId: string, servicos: string[]) {
    if (!servicos.length) return
    await this.tx.profissionalServico.createMany({
      data: servicos.map(servicoId => ({ salonId: this.ctx.salonId, profissionalId, servicoId })),
    })
  }
}
