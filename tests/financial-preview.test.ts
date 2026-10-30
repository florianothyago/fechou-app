import { describe, expect, it, vi, beforeEach } from 'vitest'
import type { PrismaClient } from '@prisma/client'
import { FinanceiroUseCases } from '@/modules/financeiro/application/use-cases/FinanceiroUseCases'
import { PrismaFinanceiroRepository } from '@/modules/financeiro/infrastructure/PrismaFinanceiroRepository'
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '@/shared/errors/domain-errors'
import type { FinancialContext } from '@/modules/financeiro/application/ports/IFinanceiroRepository'

const SALON_ID = 'salon-preview-1'
const EXEC_PROF_ID = 'prof-exec-1'
const ASSIST_PROF_ID = 'prof-assist-1'
const FORNECEDOR_PROF_ID = 'prof-forn-1'
const CLIENT_ID = 'client-1'
const SERVICE_ID = 'service-1'
const APPOINTMENT_ID = 'appointment-1'

const managerCtx: FinancialContext = {
  salonId: SALON_ID,
  userId: 'user-manager-1',
  role: 'gestor',
  profissionalId: null,
}

const receptionCtx: FinancialContext = { salonId: SALON_ID, userId: 'user-reception-1', role: 'recepcionista', profissionalId: null }

const professionalCtx: FinancialContext = {
  salonId: SALON_ID,
  userId: 'user-prof-1',
  role: 'profissional',
  profissionalId: EXEC_PROF_ID,
}

describe('FIN-B — prévia autoritativa de fechamento e expectedPreviewVersion', () => {
  let servicePrice = 200
  let appointmentStatus = 'agendado'
  let storedReceipt: { actorId: string; requestFingerprint: string; result: unknown } | null = null
  const activeProfessionals = new Set([EXEC_PROF_ID, ASSIST_PROF_ID, FORNECEDOR_PROF_ID])

  const usuarioFindUnique = vi.fn(async ({ where }: { where: { id: string; salonId: string } }) => {
    if (where.salonId !== SALON_ID) return null
    if (where.id === 'user-manager-1') {
      return { id: where.id, salonId: SALON_ID, papel: 'gestor', profissionalId: null, profissional: null }
    }
    if (where.id === 'user-reception-1') return { id: where.id, salonId: SALON_ID, papel: 'recepcionista', profissionalId: null, profissional: null }
    if (where.id === 'user-prof-1') {
      return {
        id: where.id,
        salonId: SALON_ID,
        papel: 'profissional',
        profissionalId: EXEC_PROF_ID,
        profissional: { salonId: SALON_ID, ativo: activeProfessionals.has(EXEC_PROF_ID) },
      }
    }
    return null
  })

  const agendamentoFindFirst = vi.fn(async ({ where }: { where: { id: string; salonId: string } }) => {
    if (where.id !== APPOINTMENT_ID || where.salonId !== SALON_ID) return null
    return {
      id: APPOINTMENT_ID,
      salonId: SALON_ID,
      profissionalId: EXEC_PROF_ID,
      clienteId: CLIENT_ID,
      servicoId: SERVICE_ID,
      status: appointmentStatus,
      profissional: {
        id: EXEC_PROF_ID,
        salonId: SALON_ID,
        nome: 'Joana',
        tipoVinculo: 'comissionada',
        geraFinanceiro: true,
        ativo: activeProfessionals.has(EXEC_PROF_ID),
      },
      cliente: { id: CLIENT_ID, salonId: SALON_ID, nome: 'Maria' },
      servico: { id: SERVICE_ID, salonId: SALON_ID, nome: 'Mechas', precoBase: servicePrice, duracaoMinutos: 120 },
      adicionais: [
        {
          adicionalId: 'adic-2',
          profissionalId: EXEC_PROF_ID,
          fornecedorId: null,
          adicional: {
            id: 'adic-2',
            salonId: SALON_ID,
            nome: 'Finalizacao',
            preco: 30,
            modoComissao: 'fixo',
            valorFixo: 10,
          },
        },
        {
          adicionalId: 'adic-1',
          profissionalId: EXEC_PROF_ID,
          fornecedorId: null,
          adicional: {
            id: 'adic-1',
            salonId: SALON_ID,
            nome: 'Tonalizante',
            preco: 50,
            modoComissao: 'herda',
            valorFixo: 0,
          },
        },
      ],
    }
  })

  const reguaFindMany = vi.fn(async () => [
    { id: 'regua-padrao', nome: 'Padrao 30/20/50', percentualA: 30, percentualB: 20, percentualC: 50 },
  ])
  const reguaAdicionalFindMany = vi.fn(async () => [])
  const profissionalFindFirst = vi.fn(async ({ where }: { where: { id: string; salonId: string; ativo: boolean } }) => {
    if (where.salonId === SALON_ID && where.ativo && activeProfessionals.has(where.id)) {
      return { id: where.id, salonId: SALON_ID, ativo: true }
    }
    return null
  })

  const agendamentoUpdateMany = vi.fn(async () => {
    if (appointmentStatus !== 'agendado' && appointmentStatus !== 'em_atendimento') return { count: 0 }
    appointmentStatus = 'finalizado'
    return { count: 1 }
  })
  const pagamentoCreate = vi.fn(async () => ({ id: 'pay-1' }))
  const comissaoCreate = vi.fn(async () => ({ id: 'com-1' }))
  const comissaoBeneficiarioCreateMany = vi.fn(async () => ({ count: 2 }))
  const saldoFindFirst = vi.fn(async () => null)
  const saldoCreate = vi.fn(async () => ({ id: 'saldo-1' }))
  const saldoUpdate = vi.fn(async () => ({ id: 'saldo-1' }))
  const ledgerCreate = vi.fn(async () => ({ id: 'ledger-1' }))
  const outboxCreate = vi.fn(async () => ({}))
  const annotationCreate = vi.fn(async () => ({}))
  const adicionaisDelete = vi.fn(async () => ({count: 2}))
  const adicionaisCreate = vi.fn(async () => ({count: 1}))
  const ledgerFindMany = vi.fn(async () => [{ valor: -140 }])

  const tx = {
    usuario: { findUnique: usuarioFindUnique },
    agendamento: { findFirst: agendamentoFindFirst, updateMany: agendamentoUpdateMany },
    reguaComissao: { findMany: reguaFindMany },
    reguaComissaoAdicional: { findMany: reguaAdicionalFindMany },
    regraRepasse: { findFirst: vi.fn(async () => null) },
    salon: { findFirst: vi.fn(async () => ({timeZone:'America/Sao_Paulo'})) },
    adicional: { findMany: vi.fn(async () => [{id:'adic-3',salonId:SALON_ID,nome:'Novo',preco:20,duracaoMinutos:0,modoComissao:'herda',valorFixo:0,reguas:[]}]) },
    agendamentoAdicional: { deleteMany: adicionaisDelete, createMany: adicionaisCreate },
    profissional: { findFirst: profissionalFindFirst },
    pagamento: { create: pagamentoCreate },
    comissao: { create: comissaoCreate },
    comissaoBeneficiario: { createMany: comissaoBeneficiarioCreateMany },
    saldoProfissional: { findFirst: saldoFindFirst, create: saldoCreate, update: saldoUpdate },
    ledger: { create: ledgerCreate, findMany: ledgerFindMany },
    clienteAnotacaoTecnica: { create: annotationCreate },
    domainEventOutbox: { create: outboxCreate },
    idempotentOperation: {
      findUnique: vi.fn(async () => storedReceipt),
      create: vi.fn(async ({ data }) => {
        storedReceipt = { actorId: data.actorId, requestFingerprint: data.requestFingerprint, result: null }
      }),
      update: vi.fn(async ({ data }) => {
        if (storedReceipt) storedReceipt.result = data.result
      }),
    },
  }

  const client = {
    $transaction: vi.fn(async (work: (t: typeof tx) => Promise<unknown>) => work(tx)),
  } as unknown as PrismaClient

  const useCases = new FinanceiroUseCases(new PrismaFinanceiroRepository(client))

  beforeEach(() => {
    vi.clearAllMocks()
    servicePrice = 200
    appointmentStatus = 'agendado'
    storedReceipt = null
    activeProfessionals.clear()
    activeProfessionals.add(EXEC_PROF_ID)
    activeProfessionals.add(ASSIST_PROF_ID)
    activeProfessionals.add(FORNECEDOR_PROF_ID)
  })

  it('rateia o valor total por item e limita comissão fixa ao valor rateado', async () => {
    const preview = await useCases.previaFechamento(managerCtx, { agendamentoId: APPOINTMENT_ID, formaPagamento: 'pix', valorCobrado: 28 })
    expect(preview.valorServicos).toBe(28)
    expect(preview.descontoAplicado).toBe(252)
    expect(preview.distribuicao).toEqual({ salao: 12.5, profissionais: [{ profissionalId: EXEC_PROF_ID, valor: 15.5 }] })
  })

  it('não altera silenciosamente valor cobrado maior que o catálogo', async () => {
    await expect(useCases.previaFechamento(managerCtx, {agendamentoId:APPOINTMENT_ID,formaPagamento:'pix',valorCobrado:281})).rejects.toBeInstanceOf(ValidationError)
  })

  it('permite retirar adicionais da comanda na prévia', async () => {
    const preview = await useCases.previaFechamento(managerCtx, { agendamentoId: APPOINTMENT_ID, formaPagamento: 'pix', adicionalIds: [] })
    expect(preview.valorServicos).toBe(200)
  })

  it('fecha com adicional selecionado e mantém o registro consistente', async () => {
    const result = await useCases.fechar(managerCtx, {agendamentoId: APPOINTMENT_ID, formaPagamento:'pix', adicionalIds:['adic-3']}, 'selection')
    expect(result.valorTotal).toBe(220)
    expect(adicionaisCreate).toHaveBeenCalledWith({data:[{agendamentoId:APPOINTMENT_ID,adicionalId:'adic-3',profissionalId:EXEC_PROF_ID,fornecedorId:null}]})
  })

  it('rejeita adicional que não pertence ao catálogo vinculado', async () => {
    await expect(useCases.previaFechamento(managerCtx, {agendamentoId:APPOINTMENT_ID,formaPagamento:'pix',adicionalIds:['de-outro-servico']})).rejects.toBeInstanceOf(ValidationError)
  })

  it('inclui próximo repasse na prévia mesmo quando não há regra cadastrada', async () => {
    const preview = await useCases.previaProjetada(professionalCtx, { agendamentoId: APPOINTMENT_ID, formaPagamento: 'pix' })
    expect(preview).toHaveProperty('proximoRepasse', null)
    const recepcao = await useCases.previaProjetada(receptionCtx, { agendamentoId: APPOINTMENT_ID, formaPagamento: 'pix' })
    expect(recepcao).not.toHaveProperty('proximoRepasse')
  })

  it('M4 fecha para recepcionista, grava anotação para a profissional e projeta o replay', async () => {
    const input = { agendamentoId: APPOINTMENT_ID, formaPagamento: 'pix', anotacaoTecnica: 'fórmula da cor' }
    const preview = await useCases.previaProjetada(receptionCtx, input)
    expect(preview).not.toHaveProperty('distribuicao')
    const first = await useCases.fecharProjetado(receptionCtx, input, 'operation-reception')
    expect(first).not.toHaveProperty('comissao')
    expect(first).toHaveProperty('previewVersion', preview.previewVersion)
    expect(annotationCreate).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ salonId: SALON_ID, clienteId: CLIENT_ID, agendamentoId: APPOINTMENT_ID, autorProfissionalId: EXEC_PROF_ID, texto: 'fórmula da cor' }) }))
    expect(await useCases.fecharProjetado(receptionCtx, input, 'operation-reception')).toEqual(first)
    expect(annotationCreate).toHaveBeenCalledTimes(1)
  })

  it('M4 limita o recibo da profissional à sua parcela e impede replay por outra pessoa', async () => {
    const input = { agendamentoId: APPOINTMENT_ID, formaPagamento: 'pix' }
    const first = await useCases.fecharProjetado(professionalCtx, input, 'operation-professional')
    expect(first).toMatchObject({ minhaParte: 135, valorTotal: 280 })
    expect(first).not.toHaveProperty('comissao')
    expect(await useCases.fecharProjetado(professionalCtx, input, 'operation-professional')).toEqual(first)
    await expect(useCases.fecharProjetado(receptionCtx, input, 'operation-professional')).rejects.toThrow(ForbiddenError)
  })

  it('M4 recupera parcela legada do ledger e omite versão não armazenada', async () => {
    const input = { agendamentoId: APPOINTMENT_ID, formaPagamento: 'pix' }
    await useCases.fecharProjetado(professionalCtx, input, 'operation-legacy')
    const stored = storedReceipt as unknown as { result: Record<string, unknown> }
    delete stored.result.creditosProfissionais
    delete stored.result.previewVersion
    const replay = await useCases.fecharProjetado(professionalCtx, input, 'operation-legacy')
    expect(replay).toHaveProperty('minhaParte', 140)
    expect(replay).not.toHaveProperty('previewVersion')
    expect(ledgerFindMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ salonId: SALON_ID, agendamentoId: APPOINTMENT_ID, profissionalId: EXEC_PROF_ID }) }))
  })

  it('AC-FIN-B1: calcula prévia server-authoritative com desconto, adicionais, fornecedor, assistente e gorjeta sem gravar no banco', async () => {
    const preview = await useCases.previaFechamento(managerCtx, {
      agendamentoId: APPOINTMENT_ID,
      formaPagamento: 'pix',
      valorCobrado: 180,
      valorGorjeta: 30,
      fornecedorPrincipalId: FORNECEDOR_PROF_ID,
      assistenteId: ASSIST_PROF_ID,
      taxaAssistente: 15,
    })

    // 180 é rateado sobre os preços de 200, 30 e 50; comissões usam essas bases.
    expect(preview).toEqual({
      agendamentoId: APPOINTMENT_ID,
      unit: 'BRL',
      valorServicos: 180,
      valorGorjeta: 30,
      valorTotal: 210,
      descontoAplicado: 100,
      proximoRepasse: null,
      distribuicao: {
        salao: 63.93,
        profissionais: [
          { profissionalId: ASSIST_PROF_ID, valor: 15 },
          { profissionalId: EXEC_PROF_ID, valor: 105.36 },
          { profissionalId: FORNECEDOR_PROF_ID, valor: 25.71 },
        ],
      },
      previewVersion: expect.stringMatching(/^pv1_[0-9a-f]{64}$/),
    })

    expect(pagamentoCreate).not.toHaveBeenCalled()
    expect(comissaoCreate).not.toHaveBeenCalled()
    expect(ledgerCreate).not.toHaveBeenCalled()
    expect(agendamentoUpdateMany).not.toHaveBeenCalled()

    // Preview version é determinística e independe da forma de pagamento
    const preview2 = await useCases.previaFechamento(professionalCtx, {
      agendamentoId: APPOINTMENT_ID,
      formaPagamento: 'dinheiro',
      valorCobrado: 180,
      valorGorjeta: 30,
      fornecedorPrincipalId: FORNECEDOR_PROF_ID,
      assistenteId: ASSIST_PROF_ID,
      taxaAssistente: 15,
    })
    expect(preview2.previewVersion).toBe(preview.previewVersion)
  })

  it('AC-FIN-B1: rejeita expectedPreviewVersion na chamada de prévia, formato inválido no fechamento e detecta PREVIEW_SUPERADA (409) quando preço muda', async () => {
    await expect(
      useCases.previaFechamento(managerCtx, {
        agendamentoId: APPOINTMENT_ID,
        formaPagamento: 'pix',
        expectedPreviewVersion: 'pv1_' + '0'.repeat(64),
      }),
    ).rejects.toBeInstanceOf(ValidationError)

    await expect(
      useCases.fechar(
        managerCtx,
        { agendamentoId: APPOINTMENT_ID, formaPagamento: 'pix', expectedPreviewVersion: 'invalida' },
        'op-invalid-version',
      ),
    ).rejects.toBeInstanceOf(ValidationError)

    const preview = await useCases.previaFechamento(managerCtx, {
      agendamentoId: APPOINTMENT_ID,
      formaPagamento: 'pix',
      valorGorjeta: 20,
    })

    // Preço base do serviço muda antes do fechamento
    servicePrice = 220

    await expect(
      useCases.fechar(
        managerCtx,
        {
          agendamentoId: APPOINTMENT_ID,
          formaPagamento: 'pix',
          valorGorjeta: 20,
          expectedPreviewVersion: preview.previewVersion,
        },
        'op-stale-preview',
      ),
    ).rejects.toMatchObject({
      name: 'ConflictError',
      code: 'PREVIEW_SUPERADA',
      statusCode: 409,
    })
    expect(pagamentoCreate).not.toHaveBeenCalled()
    expect(agendamentoUpdateMany).not.toHaveBeenCalled()
  })

  it('AC-FIN-B1: fechamento com expectedPreviewVersion coincidente grava e replay posterior retorna recibo original mesmo após mudança de preço e sem exigir nova prévia', async () => {
    const preview = await useCases.previaFechamento(managerCtx, {
      agendamentoId: APPOINTMENT_ID,
      formaPagamento: 'pix',
      valorCobrado: 180,
      valorGorjeta: 30,
      fornecedorPrincipalId: FORNECEDOR_PROF_ID,
      assistenteId: ASSIST_PROF_ID,
      taxaAssistente: 15,
    })

    const closed = await useCases.fechar(
      managerCtx,
      {
        agendamentoId: APPOINTMENT_ID,
        formaPagamento: 'pix',
        valorCobrado: 180,
        valorGorjeta: 30,
        fornecedorPrincipalId: FORNECEDOR_PROF_ID,
        assistenteId: ASSIST_PROF_ID,
        taxaAssistente: 15,
        expectedPreviewVersion: preview.previewVersion,
      },
      'op-close-ok',
    )

    expect(closed.valorTotal).toBe(preview.valorTotal)
    expect(closed.descontoAplicado).toBe(preview.descontoAplicado)
    expect(closed.comissao.lucroSalao).toBe(preview.distribuicao.salao)
    expect(closed.comissao.totalProfissional).toBe(
      preview.distribuicao.profissionais.reduce((sum, p) => sum + p.valor, 0),
    )

    // Mesmo se o preço do serviço mudar depois do commit, o replay da mesma operação devolve o recibo original
    servicePrice = 350
    const replay = await useCases.fechar(
      managerCtx,
      {
        agendamentoId: APPOINTMENT_ID,
        formaPagamento: 'pix',
        valorCobrado: 180,
        valorGorjeta: 30,
        fornecedorPrincipalId: FORNECEDOR_PROF_ID,
        assistenteId: ASSIST_PROF_ID,
        taxaAssistente: 15,
        expectedPreviewVersion: preview.previewVersion,
      },
      'op-close-ok',
    )
    expect(replay).toEqual(closed)
    expect(pagamentoCreate).toHaveBeenCalledTimes(1)
  })

  it('AC-FIN-B1: preserva compatibilidade quando expectedPreviewVersion é omitida e valida isolamento de ator/beneficiário', async () => {
    const closedWithoutVersion = await useCases.fechar(
      managerCtx,
      { agendamentoId: APPOINTMENT_ID, formaPagamento: 'pix' },
      'op-legacy-close',
    )
    expect(closedWithoutVersion.status).toBe('finalizado')

    appointmentStatus = 'agendado'
    // Profissional tentando prévia de comanda de outra profissional
    await expect(
      useCases.previaFechamento(
        { salonId: SALON_ID, userId: 'user-prof-1', role: 'profissional', profissionalId: 'other-prof' },
        { agendamentoId: APPOINTMENT_ID, formaPagamento: 'pix' },
      ),
    ).rejects.toBeInstanceOf(ForbiddenError)

    // Beneficiário inativo ou de outro salão é negado na prévia
    activeProfessionals.delete(ASSIST_PROF_ID)
    await expect(
      useCases.previaFechamento(managerCtx, {
        agendamentoId: APPOINTMENT_ID,
        formaPagamento: 'pix',
        assistenteId: ASSIST_PROF_ID,
        taxaAssistente: 10,
      }),
    ).rejects.toBeInstanceOf(NotFoundError)
  })
})
