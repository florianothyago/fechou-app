import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { gerarSlots, horaParaMinutos } from '@/lib/calcDisponibilidade'

export const dynamic = 'force-dynamic'

// GET /api/agenda-grid?data=2026-06-29 → grade profissionais × slots
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const dataParam = searchParams.get('data')
  const data = dataParam ? new Date(dataParam + 'T00:00:00') : new Date()
  data.setHours(0, 0, 0, 0)
  const amanha = new Date(data)
  amanha.setDate(amanha.getDate() + 1)

  const salon = await db.salon.findFirst()
  if (!salon) return NextResponse.json({ erro: 'Nenhum salon cadastrado' }, { status: 400 })

  // Hardcoded até Fase 1.1 (horaAbertura/horaFechamento no Salon)
  const horaAbertura = '08:00'
  const horaFechamento = '20:00'

  const profissionais = await db.profissional.findMany({
    where: { ativo: true },
    orderBy: { nome: 'asc' },
  })

  const agendamentos = await db.agendamento.findMany({
    where: { dataHora: { gte: data, lt: amanha } },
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
        const inicioMin = dt.getHours() * 60 + dt.getMinutes()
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
          hora: dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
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
  })

  return NextResponse.json({
    salon: salon.nome,
    data: dataExtenso,
    dataISO: data.toISOString().split('T')[0],
    slots,
    horaAbertura,
    horaFechamento,
    profissionais: grade,
  })
}