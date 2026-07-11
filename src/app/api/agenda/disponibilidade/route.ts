import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'

export const dynamic = 'force-dynamic'

/**
 * GET /api/agenda/disponibilidade?profissionalId=xxx&data=YYYY-MM-DD&duracaoServico=60
 * Retorna slots disponíveis para um profissional em uma data, considerando a duração do serviço
 */
export async function GET(request: Request) {
  const salonId = getSalonId(request)
  const { searchParams } = new URL(request.url)
  const profissionalId = searchParams.get('profissionalId')
  const dataStr = searchParams.get('data')
  const duracaoStr = searchParams.get('duracaoServico')

  if (!profissionalId || !dataStr || !duracaoStr) {
    return NextResponse.json({ erro: 'profissionalId, data e duracaoServico sao obrigatorios' }, { status: 400 })
  }

  const duracao = parseInt(duracaoStr, 10)
  const [ano, mes, dia] = dataStr.split('-').map(Number)
  const dataInicio = new Date(ano, mes - 1, dia, 0, 0, 0, 0)
  const dataFim = new Date(ano, mes - 1, dia, 23, 59, 59, 999)

  // Busca horário de funcionamento do salão
  const salon = await db.salon.findUnique({ where: { id: salonId } })
  const horaAbertura = salon?.horaAbertura ?? 480   // default 08:00
  const horaFechamento = salon?.horaFechamento ?? 1200 // default 20:00

  // Busca agendamentos do profissional na data (somente agendados)
  const agendamentos = await db.agendamento.findMany({
    where: {
      salonId,
      profissionalId,
      status: 'agendado',
      dataHora: { gte: dataInicio, lte: dataFim },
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
    const inicioMin = dt.getHours() * 60 + dt.getMinutes()
    let durAg = ag.servico.duracaoMinutos
    for (const ad of ag.adicionais) {
      durAg += ad.adicional.duracaoMinutos
    }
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
