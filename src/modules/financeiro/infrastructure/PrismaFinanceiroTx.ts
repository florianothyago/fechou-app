import { type Prisma, type PrismaClient } from '@prisma/client'
import { db } from '@/lib/db'
import { NotFoundError } from '@/shared/errors/domain-errors'
import { proximoVencimentoRepasse } from '../application/queries/proximo-repasse'
import { PrismaOperationRunner } from '@/shared/events/transactional-outbox'
import type { IDurableOperation } from '@/shared/application/ports/IDurableOperation'
import type { IUnitOfWork } from '@/shared/application/ports/IUnitOfWork'
import type { ActiveIdentitySnapshot } from '@/modules/identidade'
import type {
  ModoComissaoAdicional,
  ResultadoComissaoItem,
  TipoVinculo,
} from '../domain/comissao/types'
import type { FinancialContext } from '../application/ports/IFinanceiroRepository'
import type {
  BalanceSnapshot,
  ClosingSnapshot,
  FinanceiroTx,
  IFinanceiroCommandsFactory,
  LedgerSnapshot,
  LedgerWrite,
  PaymentWrite,
} from '../application/ports/FinanceiroTx'

export class PrismaFinanceiroTx implements FinanceiroTx {
  constructor(
    private readonly tx: Prisma.TransactionClient,
    private readonly ctx: FinancialContext,
  ) {}

  async salonTimeZone(): Promise<string> {
    const salon = await this.tx.salon.findFirst({ where: { id: this.ctx.salonId }, select: { timeZone: true } })
    if (!salon) throw new NotFoundError('Salão não encontrado')
    if (!salon.timeZone) throw new Error('Fuso do salão não configurado')
    return salon.timeZone
  }

  async nextPayout(profissionalId: string, now: Date) {
    const [rule, salon] = await Promise.all([this.tx.regraRepasse.findFirst({where:{salonId:this.ctx.salonId,profissionalId}}), this.tx.salon.findFirst({where:{id:this.ctx.salonId},select:{timeZone:true}})])
    return rule && salon ? proximoVencimentoRepasse(rule,salon.timeZone,now) : null
  }

  async activeIdentity(userId: string): Promise<ActiveIdentitySnapshot | null> {
    const userDelegate = (this.tx as unknown as { usuario?: Prisma.TransactionClient['usuario'] }).usuario
    if (!userDelegate?.findUnique) {
      return {
        userId: this.ctx.userId,
        salonId: this.ctx.salonId,
        papel: this.ctx.role,
        profissionalId: this.ctx.profissionalId ?? null,
        professionalSalonId: this.ctx.profissionalId ? this.ctx.salonId : null,
        professionalActive: this.ctx.profissionalId ? true : null,
      }
    }
    const user = await userDelegate.findUnique({
      where: { id: userId, salonId: this.ctx.salonId },
      select: {
        id: true,
        salonId: true,
        profissionalId: true,
        papel: true,
        profissional: { select: { salonId: true, ativo: true } },
      },
    })
    if (!user) return null
    return {
      userId: user.id,
      salonId: user.salonId,
      papel: user.papel,
      profissionalId: user.profissionalId ?? null,
      professionalSalonId: user.profissional?.salonId ?? null,
      professionalActive: user.profissional?.ativo ?? null,
    }
  }

  async loadClosing(agendamentoId: string): Promise<ClosingSnapshot | null> {
    const a = await this.tx.agendamento.findFirst({
      where: { id: agendamentoId, salonId: this.ctx.salonId },
      include: {
        profissional: true,
        cliente: true,
        servico: true,
        adicionais: { include: { adicional: true } },
      },
    })
    if (!a) return null

    const rules = await this.tx.reguaComissao.findMany({
      where: { OR:[{servicoId:a.servicoId,servico:{salonId:this.ctx.salonId}},{salonId:this.ctx.salonId,servicos:{some:{salonId:this.ctx.salonId,servicoId:a.servicoId}}}] },
      orderBy: { nome: 'asc' },
    })

    const adicionais: ClosingSnapshot['adicionais'] = []
    for (const extra of a.adicionais) {
      const reguas = await this.tx.reguaComissaoAdicional.findMany({
        where: { adicionalId: extra.adicionalId, adicional: { salonId: this.ctx.salonId } },
        orderBy: { nome: 'asc' },
      })
      adicionais.push({
        profissionalId: extra.profissionalId,
        fornecedorId: extra.fornecedorId ?? null,
        adicional: {
          id: extra.adicional.id,
          salonId: extra.adicional.salonId,
          nome: extra.adicional.nome,
          preco: extra.adicional.preco,
          duracaoMinutos: extra.adicional.duracaoMinutos,
          modoComissao: extra.adicional.modoComissao as ModoComissaoAdicional,
          valorFixo: extra.adicional.valorFixo,
          reguas,
        },
      })
    }

    return {
      id: a.id,
      salonId: a.salonId,
      status: a.status,
      profissional: {
        id: a.profissionalId ?? a.profissional.id,
        salonId: a.profissional.salonId,
        nome: a.profissional.nome,
        tipoVinculo: a.profissional.tipoVinculo as TipoVinculo,
        geraFinanceiro: a.profissional.geraFinanceiro,
        ativo: a.profissional.ativo ?? true,
      },
      cliente: {
        id: a.cliente.id,
        salonId: a.cliente.salonId,
        nome: a.cliente.nome,
      },
      servico: {
        id: a.servico.id,
        salonId: a.servico.salonId,
        nome: a.servico.nome,
        precoBase: a.servico.precoBase,
        duracaoMinutos: a.servico.duracaoMinutos,
        reguas: rules,
      },
      adicionais,
    }
  }

  async activeProfessionalIds(ids: readonly string[]): Promise<readonly string[]> {
    const unique = Array.from(new Set(ids.filter(Boolean)))
    const active: string[] = []
    for (const profId of unique) {
      const found = await this.tx.profissional.findFirst({
        where: { id: profId, salonId: this.ctx.salonId, ativo: true },
      })
      if (found) active.push(profId)
    }
    return active
  }

  async loadAdditionalItems(servicoId: string, ids: string[], profissionalId: string): Promise<ClosingSnapshot['adicionais']> {
    const rows = await this.tx.adicional.findMany({ where: { id: { in: ids }, salonId: this.ctx.salonId, ativo: true, servicosVinculados: { some: { servicoId, servico: { salonId: this.ctx.salonId } } } }, include: { reguas: { orderBy: { nome: 'asc' } } } })
    return rows.map(row => ({ profissionalId, fornecedorId: null, adicional: { id: row.id, salonId: row.salonId, nome: row.nome, preco: row.preco, duracaoMinutos: row.duracaoMinutos, modoComissao: row.modoComissao as ModoComissaoAdicional, valorFixo: row.valorFixo, reguas: row.reguas } }))
  }

  async saveAdditionalItems(agendamentoId: string, items: ClosingSnapshot['adicionais']): Promise<void> {
    await this.tx.agendamentoAdicional.deleteMany({ where: { agendamentoId, agendamento: { salonId: this.ctx.salonId } } })
    if (items.length) await this.tx.agendamentoAdicional.createMany({ data: items.map(item => ({ agendamentoId, adicionalId: item.adicional.id, profissionalId: item.profissionalId, fornecedorId: item.fornecedorId })) })
  }

  async loadBalance(profissionalId: string): Promise<BalanceSnapshot | null> {
    const saldo = await this.tx.saldoProfissional.findFirst({
      where: { profissionalId, salonId: this.ctx.salonId },
      include: { profissional: true },
    })
    if (!saldo) return null
    return {
      profissionalId: saldo.profissionalId,
      nome: saldo.profissional.nome,
      saldoAPagar: saldo.saldoAPagar,
    }
  }

  async loadLedger(id: string): Promise<LedgerSnapshot | null> {
    const row = await this.tx.ledger.findFirst({
      where: { id, salonId: this.ctx.salonId },
    })
    if (!row) return null
    return {
      id: row.id,
      salonId: row.salonId,
      agendamentoId: row.agendamentoId ?? null,
      profissionalId: row.profissionalId ?? null,
      tipoMovimento: row.tipoMovimento,
      descricao: row.descricao,
      valor: row.valor,
      estornoDeId: row.estornoDeId ?? null,
    }
  }

  async findReversal(originalId: string): Promise<{ id: string } | null> {
    const row = await this.tx.ledger.findFirst({
      where: { estornoDeId: originalId, salonId: this.ctx.salonId },
    })
    return row ? { id: row.id } : null
  }

  async markFinalized(id: string, expectedStatus: string): Promise<boolean> {
    const updated = await this.tx.agendamento.updateMany({
      where: { id, salonId: this.ctx.salonId, status: expectedStatus },
      data: { status: 'finalizado' },
    })
    return updated.count > 0
  }

  async writeTechnicalNote(value: { clienteId: string; agendamentoId: string; profissionalId: string; texto: string }): Promise<void> {
    await this.tx.clienteAnotacaoTecnica.create({ data: { salonId: this.ctx.salonId, clienteId: value.clienteId, agendamentoId: value.agendamentoId, autorProfissionalId: value.profissionalId, texto: value.texto } })
  }

  async closingProfessionalAmount(agendamentoId: string, profissionalId: string): Promise<number | undefined> {
    const rows = await this.tx.ledger.findMany({ where: { salonId: this.ctx.salonId, agendamentoId, profissionalId, tipoMovimento: 'comissao_profissional', estornoDeId: null }, select: { valor: true } })
    return rows.length ? Math.round(-rows.reduce((sum, row) => sum + row.valor, 0) * 100) / 100 : undefined
  }

  async writePayment(value: PaymentWrite): Promise<void> {
    await this.tx.pagamento.create({
      data: {
        agendamentoId: value.agendamentoId,
        formaPagamento: value.formaPagamento,
        valorTotal: value.valorTotal,
        valorServicos: value.valorServicos,
        valorGorjeta: value.valorGorjeta,
        dataPagamento: value.dataPagamento,
      },
    })
  }

  async writeCommissions(agendamentoId: string, values: readonly ResultadoComissaoItem[]): Promise<void> {
    for (const c of values) {
      const record = await this.tx.comissao.create({
        data: {
          agendamentoId,
          itemTipo: c.itemTipo,
          itemId: c.itemId,
          reguaNome: c.reguaNome,
          valorItem: c.valorItem,
        },
      })
      await this.tx.comissaoBeneficiario.createMany({
        data: c.beneficiarios
          .filter(b => b.valor > 0)
          .map(b => ({ ...b, comissaoId: record.id })),
      })
    }
  }

  async creditBalance(profissionalId: string, amount: number): Promise<void> {
    const existing = await this.tx.saldoProfissional.findFirst({
      where: { profissionalId, salonId: this.ctx.salonId },
    })
    if (existing) {
      await this.tx.saldoProfissional.update({
        where: { id: existing.id, salonId: this.ctx.salonId },
        data: { saldoAPagar: { increment: amount } },
      })
    } else {
      await this.tx.saldoProfissional.create({
        data: { profissionalId, salonId: this.ctx.salonId, saldoAPagar: amount },
      })
    }
  }

  async changeBalance(
    profissionalId: string,
    delta: number,
    minimumBefore: number | null,
  ): Promise<boolean> {
    const updated = await this.tx.saldoProfissional.updateMany({
      where: {
        salonId: this.ctx.salonId,
        profissionalId,
        ...(minimumBefore !== null ? { saldoAPagar: { gte: minimumBefore } } : {}),
      },
      data: {
        saldoAPagar: delta >= 0 ? { increment: delta } : { decrement: -delta },
      },
    })
    return updated.count > 0
  }

  async appendLedger(value: LedgerWrite): Promise<{ id: string; valor: number }> {
    const created = await this.tx.ledger.create({
      data: {
        salonId: this.ctx.salonId,
        agendamentoId: value.agendamentoId,
        profissionalId: value.profissionalId,
        tipoMovimento: value.tipoMovimento,
        ...(value.formaSaida?{formaSaida:value.formaSaida}:{}),
        descricao: value.descricao,
        valor: value.valor,
        ...(value.estornoDeId ? { estornoDeId: value.estornoDeId } : {}),
      },
    })
    return {
      id: created?.id ?? 'ledger-entry',
      valor: created?.valor ?? value.valor,
    }
  }

  async listLedgerForClosing(
    start: Date,
    endExclusive: Date,
  ): Promise<readonly { valor: number }[]> {
    const rows = await this.tx.ledger.findMany({
      where: {
        salonId: this.ctx.salonId,
        createdAt: { gte: start, lt: endExclusive },
      },
    })
    return rows.map(r => ({ valor: r.valor }))
  }

  async createCashClosing(date: Date, totalCentavos: number): Promise<{ id: string }> {
    const caixa = await this.tx.fechamentoCaixa.create({
      data: {
        salonId: this.ctx.salonId,
        data: date,
        totalCentavos,
      },
    })
    return { id: caixa.id }
  }
}

export class PrismaFinanceiroCommandsFactory implements IFinanceiroCommandsFactory {
  constructor(private readonly client: PrismaClient = db) {}

  forActor(ctx: FinancialContext): IDurableOperation<FinanceiroTx> & IUnitOfWork<FinanceiroTx> {
    return new PrismaOperationRunner(this.client, tx => new PrismaFinanceiroTx(tx, ctx))
  }
}
