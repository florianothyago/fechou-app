import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'
import { gerarSlots } from '@/lib/calcDisponibilidade'
import { formatDataAgendamento, formatHoraAgendamento, minutosDoDia, parseLocalDateOnly } from '@/lib/agenda-time'

export const dynamic = 'force-dynamic'

// GET /api/agenda-grid?data=2026-06-29 → grade profissionais × slots
export async function GET(request: Request) {
  const salonId = getSalonId(request)
  if (!salonId) return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const dataParam = searchParams.get('data')
  const data = dataParam
    ? parseLocalDateOnly(dataParam)
    : parseLocalDateOnly(new Date().toISOString().slice(0, 10))
  const amanha = new Date(data)
  amanha.setUTCDate(amanha.getUTCDate() + 1)

  const salon = await db.salon.findUnique({ where: { id: salonId } })
  if (!salon) return NextResponse.json({ erro: 'Salao nao encontrado' }, { status: 404 })

  // Hardcoded até Fase 1.1 (horaAbertura/horaFechamento no Salon)
  const horaAbertura = '08:00'
  const horaFechamento = '20:00'

  const profissionais = await db.profissional.findMany({
    where: { salonId, ativo: true },
    orderBy: { nome: 'asc' },
  })

  const agendamentos = await db.agendamento.findMany({
    where: { salonId, dataHora: { gte: data, lt: amanha } },
    include: {
      cliente: true,
      profissional: true,
      servico: true,
      adicionais: { include: { adicional: true } },
    },
    orderBy: { dataHora: 'asc' },
  })

  const slots = gerarSlots(horaAbertura, horaFechamento)

  const grade = profissionais.map(prof => {
    const agendDaProfissional = agendamentos
      .filter(a => a.profissionalId === prof.id)
      .map(a => {
        const dt = new Date(a.dataHora)
        const durAdic = a.adicionais.reduce((s: number, ad: any) => s + ad.adicional.duracaoMinutos, 0)
        const inicioMin = minutosDoDia(dt)
        return {
          id: a.id,
          slotInicio: inicioMin,
          slotFim: inicioMin + a.servico.duracaoMinutos + durAdic,
          cliente: a.cliente.nome,
          servico: a.servico.nome,
          adicionais: a.adicionais.map((ad: any) => ad.adicional.nome),
          status: a.status,
          preco: a.servico.precoBase + a.adicionais.reduce((s: number, ad: any) => s + ad.adicional.preco, 0),
          duracaoMinutos: a.servico.duracaoMinutos + durAdic,
          hora: formatHoraAgendamento(dt),
        }
      })

    return {
      profissionalId: prof.id,
      nome: prof.nome,
      tipoVinculo: prof.tipoVinculo,
      agendamentos: agendDaProfissional,
    }
  })

  const dataExtenso = data.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  })

  return NextResponse.json({
    salon: salon.nome,
    data: dataExtenso,
    dataISO: formatDataAgendamento(data),
    slots,
    horaAbertura,
    horaFechamento,
    profissionais: grade,
  })
}
