import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { minutosDoDia, parseLocalDateOnly } from '@/lib/agenda-time'
import { OCCUPIED_APPOINTMENT_STATUSES } from '@/lib/agenda-status'
import { duracaoTotalAgendamento } from '@/lib/agenda-duration'

export const dynamic = 'force-dynamic'

/**
 * GET /api/agenda/disponibilidade?slug=meu-salao&profissionalId=xxx&data=YYYY-MM-DD&duracaoServico=60
 * Retorna slots disponíveis para um profissional em uma data, considerando a duração do serviço
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const slug = searchParams.get('slug')
  const profissionalId = searchParams.get('profissionalId')
  const dataStr = searchParams.get('data')
  const duracaoStr = searchParams.get('duracaoServico')

  if (!slug || !profissionalId || !dataStr || !duracaoStr) {
    return NextResponse.json({ erro: 'slug, profissionalId, data e duracaoServico sao obrigatorios' }, { status: 400 })
  }

  const duracao = Number(duracaoStr)
  if (!Number.isInteger(duracao) || duracao <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(dataStr)) {
    return NextResponse.json({ erro: 'data ou duracaoServico invalida' }, { status: 400 })
  }

  const salon = await db.salon.findUnique({ where: { slug } })
  if (!salon) return NextResponse.json({ erro: 'Salao nao encontrado' }, { status: 404 })

  const profissional = await db.profissional.findFirst({
    where: { id: profissionalId, salonId: salon.id, ativo: true },
    select: { id: true },
  })
  if (!profissional) return NextResponse.json({ erro: 'Profissional nao encontrado' }, { status: 404 })

  const salonId = salon.id
  let dataInicio: Date
  try {
    dataInicio = parseLocalDateOnly(dataStr)
  } catch {
    return NextResponse.json({ erro: 'data ou duracaoServico invalida' }, { status: 400 })
  }
  const [year, month, day] = dataStr.split('-').map(Number)
  if (dataInicio.getUTCFullYear() !== year || dataInicio.getUTCMonth() !== month - 1 || dataInicio.getUTCDate() !== day) {
    return NextResponse.json({ erro: 'data ou duracaoServico invalida' }, { status: 400 })
  }
  const dataFim = new Date(dataInicio.getTime() + 24 * 60 * 60 * 1000)

  const horaAbertura = salon.horaAbertura ?? 480
  const horaFechamento = salon.horaFechamento ?? 1200

  // Busca agendamentos do profissional na data (somente agendados)
  const agendamentos = await db.agendamento.findMany({
    where: {
      salonId,
      profissionalId,
      status: { in: OCCUPIED_APPOINTMENT_STATUSES },
      dataHora: { gte: dataInicio, lt: dataFim },
    },
    include: {
      servico: true,
      adicionais: { include: { adicional: true } },
    },
    orderBy: { dataHora: 'asc' },
  })

  // Converte agendamentos para faixas de minutos
  const faixasOcupadas: Array<{ inicio: number; fim: number }> = []
  for (const ag of agendamentos) {
    const dt = new Date(ag.dataHora)
    const inicioMin = minutosDoDia(dt)
    const durAg = duracaoTotalAgendamento(ag)
    faixasOcupadas.push({ inicio: inicioMin, fim: inicioMin + durAg })
  }

  // Gera slots de 30min dentro do horário de funcionamento
  const slots: string[] = []
  for (let m = horaAbertura; m + duracao <= horaFechamento; m += 30) {
    const slotFim = m + duracao

    // Verifica conflito: sobreposição [m, slotFim) ∩ [oc.inicio, oc.fim)
    let conflito = false
    for (const oc of faixasOcupadas) {
      if (m < oc.fim && slotFim > oc.inicio) {
        conflito = true
        break
      }
    }

    if (!conflito) {
      const h = Math.floor(m / 60)
      const min = m % 60
      slots.push(`${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`)
    }
  }

  return NextResponse.json({ slots })
}
