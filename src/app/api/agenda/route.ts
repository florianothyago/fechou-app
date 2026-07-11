import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'
import { temSobreposicao } from '@/lib/calcDisponibilidade'

export const dynamic = 'force-dynamic'

function minutosDoDia(data: Date): number {
  return data.getHours() * 60 + data.getMinutes()
}

function duracaoTotalAgendamento(agendamento: {
  servico: { duracaoMinutos: number }
  adicionais: Array<{ adicional: { duracaoMinutos: number } }>
}): number {
  return agendamento.servico.duracaoMinutos +
    agendamento.adicionais.reduce((total, item) => total + item.adicional.duracaoMinutos, 0)
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const dataParam = searchParams.get('data')   // YYYY-MM-DD for a specific day
  const mesParam = searchParams.get('mes')     // YYYY-MM for month overview

  const formatHora = (d: Date) =>
    d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

  // --- Month overview: return array of date strings that have appointments ---
  if (mesParam) {
    const [yearStr, monthStr] = mesParam.split('-')
    const year = parseInt(yearStr, 10)
    const month = parseInt(monthStr, 10) - 1 // 0-indexed

    const startOfMonth = new Date(year, month, 1, 0, 0, 0, 0)
    const endOfMonth = new Date(year, month + 1, 0, 23, 59, 59, 999)

    const agendamentosMes = await db.agendamento.findMany({
      where: {
        salonId: getSalonId(request),
        dataHora: { gte: startOfMonth, lte: endOfMonth },
      },
      select: { dataHora: true },
    })

    const datasSet = new Set<string>()
    for (const a of agendamentosMes) {
      const d = new Date(a.dataHora)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      datasSet.add(key)
    }

    return NextResponse.json({ datas: Array.from(datasSet) })
  }

  // --- Specific day or default to today ---
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  const amanha = new Date(hoje)
  amanha.setDate(amanha.getDate() + 1)

  let diaInicio = hoje
  let diaFim = amanha
  let diaExtenso: Date = hoje

  if (dataParam) {
    const [y, m, d] = dataParam.split('-').map(Number)
    diaExtenso = new Date(y, m - 1, d, 0, 0, 0, 0)
    diaInicio = new Date(y, m - 1, d, 0, 0, 0, 0)
    diaFim = new Date(y, m - 1, d + 1, 0, 0, 0, 0)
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
  })

  const itens = agendamentos.map((a) => ({
    id: a.id,
    horario: formatHora(new Date(a.dataHora)),
    cliente: a.cliente.nome,
    profissional: a.profissional.nome,
    servico: a.servico.nome,
    servicoId: a.servicoId,
    adicionais: a.adicionais.map((ad) => ad.adicional.nome),
    status: a.status,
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

    // Cliente: usa existente ou cria novo
    let clienteId = body.clienteId
    if (!clienteId && body.clienteNome) {
      const novoCliente = await db.cliente.create({
        data: {
          salonId,
          nome: body.clienteNome,
          telefone: body.clienteTelefone || '',
          ativo: true,
        },
      })
      clienteId = novoCliente.id
    }
    if (!clienteId) {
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

    // Verifica conflito de horario (mesmo profissional, mesma faixa de horario)
    const dtAgendamento = new Date(dataHora)
    const diaInicio = new Date(dtAgendamento)
    diaInicio.setHours(0, 0, 0, 0)
    const diaFim = new Date(diaInicio)
    diaFim.setDate(diaFim.getDate() + 1)

    const novoInicio = minutosDoDia(dtAgendamento)
    const novoFim = novoInicio + duracaoTotal

    const agendamentosDoDia = await db.agendamento.findMany({
      where: {
        salonId,
        profissionalId,
        status: { in: ['agendado'] },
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
      return NextResponse.json(
        { erro: 'Horario indisponivel para este profissional' },
        { status: 409 }
      )
    }

    // Cria agendamento + adicionais em transacao
    const resultado = await db.$transaction(async (tx) => {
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

      // Cria AgendamentoAdicional para cada upsell selecionado (mesma profissional)
      for (const upsell of upsellSelecionados) {
        await tx.agendamentoAdicional.create({
          data: {
            agendamentoId: agendamento.id,
            adicionalId: upsell.id,
            profissionalId, // mesma profissional do servico principal
          },
        })
      }

      return agendamento
    })

    const precoTotal = resultado.servico.precoBase + upsellSelecionados.reduce((sum, u) => sum + u.preco, 0)

    return NextResponse.json({
      id: resultado.id,
      horario: dtAgendamento.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      cliente: resultado.cliente.nome,
      profissional: resultado.profissional.nome,
      servico: resultado.servico.nome,
      upsells: upsellSelecionados.map(u => u.nome),
      status: 'agendado',
      preco: precoTotal,
      duracaoTotal,
    }, { status: 201 })
  } catch (error) {
    console.error('Erro ao criar agendamento:', error)
    return NextResponse.json({ erro: 'Erro interno ao criar agendamento' }, { status: 500 })
  }
}
