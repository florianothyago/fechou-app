import { gerarSlots, slotsDisponiveis, minutosParaHora } from '../../domain/DisponibilidadeEngine'
import { db } from '@/lib/db'
import { minutosDoDia, parseLocalDateOnly } from '@/lib/agenda-time'
import { OCCUPIED_APPOINTMENT_STATUSES } from '@/lib/agenda-status'
import { duracaoTotalAgendamento } from '@/lib/agenda-duration'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { asDTO } from './result'
import { DomainError } from '@/shared/errors/domain-errors'

export async function availability(ctx: TenantRequestContext | null, query: URLSearchParams) {
const searchParams = query
  const slug = searchParams.get('slug')
  const profissionalId = searchParams.get('profissionalId')
  const dataStr = searchParams.get('data')
  const duracaoStr = searchParams.get('duracaoServico')

  if (!slug || !profissionalId || !dataStr || !duracaoStr) {
    return asDTO({ erro: 'slug, profissionalId, data e duracaoServico sao obrigatorios' }, { status: 400 })
  }

  const duracao = Number(duracaoStr)
  if (!Number.isInteger(duracao) || duracao <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(dataStr)) {
    return asDTO({ erro: 'data ou duracaoServico invalida' }, { status: 400 })
  }

  const salon = await db.salon.findUnique({ where: { slug } })
  if (!salon) return asDTO({ erro: 'Salao nao encontrado' }, { status: 404 })

  const profissional = await db.profissional.findFirst({
    where: { id: profissionalId, salonId: salon.id, ativo: true },
    select: { id: true },
  })
  if (!profissional) return asDTO({ erro: 'Profissional nao encontrado' }, { status: 404 })

  const salonId = salon.id
  let dataInicio: Date
  try {
    dataInicio = parseLocalDateOnly(dataStr)
  } catch {
    return asDTO({ erro: 'data ou duracaoServico invalida' }, { status: 400 })
  }
  const [year, month, day] = dataStr.split('-').map(Number)
  if (dataInicio.getUTCFullYear() !== year || dataInicio.getUTCMonth() !== month - 1 || dataInicio.getUTCDate() !== day) {
    return asDTO({ erro: 'data ou duracaoServico invalida' }, { status: 400 })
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

  const slots=slotsDisponiveis(
    gerarSlots(minutosParaHora(horaAbertura),minutosParaHora(horaFechamento)),
    agendamentos.map(a=>({id:a.id,profissionalId:a.profissionalId,dataHora:a.dataHora,duracaoMinutos:duracaoTotalAgendamento(a)})),
    profissionalId,duracao,
  ).map(slot=>slot.hora)

  return asDTO({ slots })

}
