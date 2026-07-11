import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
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

/**
 * GET /api/agendar/[slug]
 * Retorna dados públicos do salão para a página de agendamento
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params

  const salon = await db.salon.findUnique({
    where: { slug },
  })

  if (!salon) {
    return NextResponse.json({ erro: 'Salao nao encontrado' }, { status: 404 })
  }

  const [profissionais, servicos] = await Promise.all([
    db.profissional.findMany({
      where: { salonId: salon.id, ativo: true },
      select: { id: true, nome: true },
      orderBy: { nome: 'asc' },
    }),
    db.servico.findMany({
      where: { salonId: salon.id, ativo: true },
      include: {
        upsells: {
          include: { adicional: { where: { ativo: true } } },
        },
      },
      orderBy: { nome: 'asc' },
    }),
  ])

  return NextResponse.json({
    nome: salon.nome,
    slug: salon.slug,
    horaAbertura: salon.horaAbertura,
    horaFechamento: salon.horaFechamento,
    profissionais,
    servicos: servicos.map(s => ({
      id: s.id,
      nome: s.nome,
      precoBase: s.precoBase,
      duracaoMinutos: s.duracaoMinutos,
      upsells: s.upsells
        .filter(u => u.adicional)
        .map(u => ({
          id: u.adicional.id,
          nome: u.adicional.nome,
          preco: u.adicional.preco,
          duracaoMinutos: u.adicional.duracaoMinutos,
        })),
    })),
  })
}

/**
 * POST /api/agendar/[slug]
 * Cria agendamento pela página pública (mesma lógica do /api/agenda POST)
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params

  const salon = await db.salon.findUnique({ where: { slug } })
  if (!salon) return NextResponse.json({ erro: 'Salao nao encontrado' }, { status: 404 })

  try {
    const body = await request.json()
    const { profissionalId, servicoId, dataHora, clienteNome, clienteTelefone, upsellIds } = body

    if (!profissionalId || !servicoId || !dataHora || !clienteNome) {
      return NextResponse.json({ erro: 'profissionalId, servicoId, dataHora e clienteNome sao obrigatorios' }, { status: 400 })
    }

    const profissional = await db.profissional.findFirst({ where: { id: profissionalId, salonId: salon.id, ativo: true } })
    const servico = await db.servico.findFirst({
      where: { id: servicoId, salonId: salon.id, ativo: true },
      include: { upsells: { include: { adicional: true } } },
    })
    if (!profissional || !servico) {
      return NextResponse.json({ erro: 'Profissional ou servico nao encontrado' }, { status: 400 })
    }

    // Cria cliente
    const cliente = await db.cliente.create({
      data: {
        salonId: salon.id,
        nome: clienteNome.trim(),
        telefone: clienteTelefone || '',
        ativo: true,
      },
    })

    // Calcula duração total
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

    // Verifica conflito
    const dtAgendamento = new Date(dataHora)
    const diaInicio = new Date(dtAgendamento)
    diaInicio.setHours(0, 0, 0, 0)
    const diaFim = new Date(diaInicio)
    diaFim.setDate(diaFim.getDate() + 1)

    const novoInicio = minutosDoDia(dtAgendamento)
    const novoFim = novoInicio + duracaoTotal

    const agendamentosDoDia = await db.agendamento.findMany({
      where: {
        salonId: salon.id,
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
      return NextResponse.json({ erro: 'Horario indisponivel' }, { status: 409 })
    }

    // Cria agendamento
    const resultado = await db.$transaction(async (tx) => {
      const agendamento = await tx.agendamento.create({
        data: {
          salonId: salon.id,
          clienteId: cliente.id,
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
    })

    return NextResponse.json({
      ok: true,
      mensagem: `Agendamento confirmado! ${resultado.cliente.nome} as ${dtAgendamento.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} com ${resultado.profissional.nome}`,
    }, { status: 201 })
  } catch (error) {
    console.error('Erro ao criar agendamento publico:', error)
    return NextResponse.json({ erro: 'Erro interno' }, { status: 500 })
  }
}
