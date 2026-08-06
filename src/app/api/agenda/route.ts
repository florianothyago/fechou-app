import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'
import { temSobreposicao } from '@/lib/calcDisponibilidade'
import { Prisma } from '@prisma/client'
import { formatDataAgendamento, formatHoraAgendamento, minutosDoDia, parseLocalDateTime, parseLocalDateOnly } from '@/lib/agenda-time'
import { OCCUPIED_APPOINTMENT_STATUSES } from '@/lib/agenda-status'
import { duracaoTotalAgendamento } from '@/lib/agenda-duration'
import { withSerializableRetry } from '@/lib/prisma-retry'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const dataParam = searchParams.get('data')   // YYYY-MM-DD for a specific day
  const mesParam = searchParams.get('mes')     // YYYY-MM for month overview

  // --- Month overview: return array of date strings that have appointments ---
  if (mesParam) {
    const [yearStr, monthStr] = mesParam.split('-')
    const year = parseInt(yearStr, 10)
    const month = parseInt(monthStr, 10) - 1 // 0-indexed

    const startOfMonth = parseLocalDateOnly(`${year}-${String(month + 1).padStart(2, '0')}-01`)
    const endOfMonth = parseLocalDateOnly(`${year}-${String(month + 2).padStart(2, '0')}-01`)

    const agendamentosMes = await db.agendamento.findMany({
      where: {
        salonId: getSalonId(request),
        dataHora: { gte: startOfMonth, lt: endOfMonth },
      },
      select: { dataHora: true },
    })

    const datasSet = new Set<string>()
    for (const a of agendamentosMes) {
      datasSet.add(formatDataAgendamento(new Date(a.dataHora)))
    }

    return NextResponse.json({ datas: Array.from(datasSet) })
  }

  // --- Specific day or default to today ---
  const agora = new Date()
  const hoje = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), agora.getUTCDate()))
  const amanha = new Date(hoje)
  amanha.setUTCDate(amanha.getUTCDate() + 1)

  let diaInicio = hoje
  let diaFim = amanha
  let diaExtenso: Date = hoje

  if (dataParam) {
    const [y, m, d] = dataParam.split('-').map(Number)
    diaExtenso = parseLocalDateOnly(dataParam)
    diaInicio = parseLocalDateOnly(dataParam)
    diaFim = new Date(diaInicio.getTime() + 24 * 60 * 60 * 1000)
  }

  const agendamentos = await db.agendamento.findMany({
    where: {
      salonId: getSalonId(request),
      dataHora: { gte: diaInicio, lt: diaFim },
    },
    include: {
      cliente: true,
      profissional: true,
      servico: true,
      adicionais: { include: { adicional: true } },
    },
    orderBy: { dataHora: 'asc' },
  })

  const dataExtenso = diaExtenso.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  })

  const itens = agendamentos.map((a) => ({
    id: a.id,
    horario: formatHoraAgendamento(new Date(a.dataHora)),
    cliente: a.cliente.nome,
    profissional: a.profissional.nome,
    servico: a.servico.nome,
    servicoId: a.servicoId,
    adicionais: a.adicionais.map((ad) => ad.adicional.nome),
    status: a.status,
    observacoes: a.observacoes,
    duracaoMinutos: duracaoTotalAgendamento(a),
    preco: a.servico.precoBase,
  }))

  return NextResponse.json({
    salon: '',
    data: dataExtenso,
    agendamentos: itens,
  })
}

interface NovoAgendamento {
  clienteId?: string
  clienteNome?: string
  clienteTelefone?: string
  profissionalId: string
  servicoId: string
  dataHora: string // ISO string
  upsellIds?: string[] // IDs dos adicionais selecionados
}

export async function POST(request: Request) {
  try {
    const body: NovoAgendamento = await request.json()
    const { profissionalId, servicoId, dataHora, upsellIds } = body

    if (!profissionalId || !servicoId || !dataHora) {
      return NextResponse.json(
        { erro: 'profissionalId, servicoId e dataHora sao obrigatorios' },
        { status: 400 }
      )
    }

    const salonId = getSalonId(request)
    if (!salonId) return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })

    // Verifica se profissional e servico existem (com upsells para calcular duracao)
    const profissional = await db.profissional.findFirst({ where: { id: profissionalId, salonId, ativo: true } })
    const servico = await db.servico.findFirst({
      where: { id: servicoId, salonId, ativo: true },
      include: { upsells: { include: { adicional: true } } },
    })
    if (!profissional || !servico) {
      return NextResponse.json({ erro: 'Profissional ou servico nao encontrado' }, { status: 400 })
    }

    if (!body.clienteId && !body.clienteNome) {
      return NextResponse.json({ erro: 'clienteId ou clienteNome sao obrigatorios' }, { status: 400 })
    }

    // Calcula duracao total (servico + upsells selecionados)
    let duracaoTotal = servico.duracaoMinutos
    let upsellSelecionados: { id: string; nome: string; preco: number }[] = []
    if (upsellIds && upsellIds.length > 0) {
      for (const uid of upsellIds) {
        const vinculo = servico.upsells.find(u => u.adicionalId === uid)
        if (vinculo && vinculo.adicional) {
          duracaoTotal += vinculo.adicional.duracaoMinutos
          upsellSelecionados.push({
            id: vinculo.adicional.id,
            nome: vinculo.adicional.nome,
            preco: vinculo.adicional.preco,
          })
        }
      }
    }

    // Verifica conflito de horario dentro da mesma transacao para evitar dupla reserva
    const dtAgendamento = parseLocalDateTime(dataHora)
    const diaInicio = parseLocalDateOnly(dataHora.split('T')[0])
    const diaFim = new Date(diaInicio.getTime() + 24 * 60 * 60 * 1000)

    const novoInicio = minutosDoDia(dtAgendamento)
    const novoFim = novoInicio + duracaoTotal

    const resultado = await withSerializableRetry(() => db.$transaction(async (tx) => {
      let clienteId = body.clienteId
      if (clienteId) {
        const cliente = await tx.cliente.findFirst({ where: { id: clienteId, salonId, ativo: true } })
        if (!cliente) throw new Error('CLIENTE_NAO_ENCONTRADO')
      } else {
        const novoCliente = await tx.cliente.create({
          data: { salonId, nome: body.clienteNome!, telefone: body.clienteTelefone || '', ativo: true },
        })
        clienteId = novoCliente.id
      }

      const agendamentosDoDia = await tx.agendamento.findMany({
        where: {
          salonId,
          profissionalId,
          status: { in: OCCUPIED_APPOINTMENT_STATUSES },
          dataHora: { gte: diaInicio, lt: diaFim },
        },
        include: {
          servico: true,
          adicionais: { include: { adicional: true } },
        },
      })

      const temConflito = agendamentosDoDia.some((agendamento) => {
        const inicioExistente = minutosDoDia(new Date(agendamento.dataHora))
        const fimExistente = inicioExistente + duracaoTotalAgendamento(agendamento)
        return temSobreposicao(novoInicio, novoFim, inicioExistente, fimExistente)
      })

      if (temConflito) {
        throw new Error('Horario indisponivel para este profissional')
      }

      const agendamento = await tx.agendamento.create({
        data: {
          salonId,
          clienteId,
          profissionalId,
          servicoId,
          dataHora: dtAgendamento,
          status: 'agendado',
        },
        include: { cliente: true, profissional: true, servico: true },
      })

      for (const upsell of upsellSelecionados) {
        await tx.agendamentoAdicional.create({
          data: {
            agendamentoId: agendamento.id,
            adicionalId: upsell.id,
            profissionalId,
          },
        })
      }

      return agendamento
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    }))

    const precoTotal = resultado.servico.precoBase + upsellSelecionados.reduce((sum, u) => sum + u.preco, 0)

    return NextResponse.json({
      id: resultado.id,
      horario: formatHoraAgendamento(dtAgendamento),
      cliente: resultado.cliente.nome,
      profissional: resultado.profissional.nome,
      servico: resultado.servico.nome,
      upsells: upsellSelecionados.map(u => u.nome),
      status: 'agendado',
      preco: precoTotal,
      duracaoTotal,
    }, { status: 201 })
  } catch (error) {
    if (error instanceof Error && error.message === 'CLIENTE_NAO_ENCONTRADO') {
      return NextResponse.json({ erro: 'Cliente nao encontrado' }, { status: 404 })
    }
    if (error instanceof Error && error.message === 'Horario indisponivel para este profissional') {
      return NextResponse.json({ erro: error.message }, { status: 409 })
    }
    console.error('Erro ao criar agendamento:', error)
    return NextResponse.json({ erro: 'Erro interno ao criar agendamento' }, { status: 500 })
  }
}
