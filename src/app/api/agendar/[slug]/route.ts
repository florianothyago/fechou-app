import { DomainError } from '@/shared/errors/domain-errors'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { temSobreposicao } from '@/lib/calcDisponibilidade'
import { Prisma } from '@prisma/client'
import { formatHoraAgendamento, parseLocalDateTime, parseLocalDateOnly } from '@/lib/agenda-time'
import { OCCUPIED_APPOINTMENT_STATUSES } from '@/lib/agenda-status'
import { duracaoTotalAgendamento } from '@/lib/agenda-duration'
import { withSerializableRetry } from '@/lib/prisma-retry'

export const dynamic = 'force-dynamic'

interface AgendamentoPublicoBody {
  profissionalId?: string
  servicoId?: string
  dataHora?: string
  clienteNome?: string
  clienteTelefone?: string
  upsellIds?: string[]
}

function minutosDoDia(data: Date): number {
  return data.getUTCHours() * 60 + data.getUTCMinutes()
}

/**
 * GET /api/agendar/[slug]
 * Retorna dados públicos do salão para a página de agendamento
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params
  const { searchParams } = new URL(request.url)
  const profissionalIdQuery = searchParams.get('profissional')

  const salon = await db.salon.findUnique({
    where: { slug },
  })

  if (!salon) {
    return NextResponse.json({ erro: 'Salao nao encontrado' }, { status: 404 })
  }

  let profissionalDedicada: { id: string; nome: string } | null = null
  if (profissionalIdQuery) {
    const prof = await db.profissional.findFirst({
      where: { id: profissionalIdQuery, salonId: salon.id, ativo: true },
      select: { id: true, nome: true },
    })
    if (prof) {
      profissionalDedicada = prof
    }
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
          where: { adicional: { is: { salonId: salon.id, ativo: true } } },
          include: { adicional: true },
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
    profissionalDedicada,
    servicos: servicos.map(s => ({
      id: s.id,
      nome: s.nome,
      precoBase: s.precoBase,
      duracaoMinutos: s.duracaoMinutos,
      upsells: s.upsells.map(u => ({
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
    const body = await request.json() as AgendamentoPublicoBody
    const { profissionalId, servicoId, dataHora, clienteNome, clienteTelefone, upsellIds } = body

    if (!profissionalId || !servicoId || !dataHora || !clienteNome) {
      return NextResponse.json({ erro: 'profissionalId, servicoId, dataHora e clienteNome sao obrigatorios' }, { status: 400 })
    }

    const profissional = await db.profissional.findFirst({ where: { id: profissionalId, salonId: salon.id, ativo: true } })
    const servico = await db.servico.findFirst({
      where: { id: servicoId, salonId: salon.id, ativo: true },
      include: {
        upsells: {
          where: { adicional: { is: { salonId: salon.id, ativo: true } } },
          include: { adicional: true },
        },
      },
    })
    if (!profissional || !servico) {
      return NextResponse.json({ erro: 'Profissional ou servico nao encontrado' }, { status: 400 })
    }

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

    // Verifica conflito dentro da mesma transacao para evitar dupla reserva
    const dtAgendamento = parseLocalDateTime(dataHora)
    const diaInicio = parseLocalDateOnly(dataHora.split('T')[0])
    const diaFim = new Date(diaInicio.getTime() + 24 * 60 * 60 * 1000)

    const novoInicio = minutosDoDia(dtAgendamento)
    const novoFim = novoInicio + duracaoTotal

    const resultado = await withSerializableRetry(() => db.$transaction(async (tx) => {
      const cliente = await tx.cliente.create({
        data: { salonId: salon.id, nome: clienteNome.trim(), telefone: clienteTelefone || '', ativo: true },
      })

      const agendamentosDoDia = await tx.agendamento.findMany({
        where: {
          salonId: salon.id,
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
        throw new Error('Horario indisponivel')
      }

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
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    }))

    return NextResponse.json({
      ok: true,
      mensagem: `Agendamento confirmado! ${resultado.cliente.nome} as ${formatHoraAgendamento(dtAgendamento)} com ${resultado.profissional.nome}`,
    }, { status: 201 })
  } catch (error) {
    if (error instanceof DomainError) return errorToHttpResponse(error)
    if (error instanceof Error && error.message === 'Horario indisponivel') {
      return NextResponse.json({ erro: error.message }, { status: 409 })
    }
    console.error('Erro ao criar agendamento publico:', error)
    return NextResponse.json({ erro: 'Erro interno' }, { status: 500 })
  }
}
