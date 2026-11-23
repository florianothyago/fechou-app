import { duracaoTotalAgendamento } from '@/lib/agenda-duration'
import { formatDataAgendamento,formatHoraAgendamento,minutosDoDia,parseLocalDateOnly } from '@/lib/agenda-time'
import { gerarSlots } from '@/lib/calcDisponibilidade'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { instantToCivilDate, toInstant, toIanaTimeZone } from '@/shared/civil-time'
import type { AgendaQuery,IAgendaReadRepository } from '../ports/IAgendaReadRepository'
import { asDTO } from './result'
import { parseCivilDate } from '@/shared/civil-time/agenda-time'
import { ValidationError } from '@/shared/errors/domain-errors'

export async function grid(ctx: TenantRequestContext | null, query: AgendaQuery, repo: IAgendaReadRepository) {
const salonId = ctx?.salonId ?? ''
  if (!salonId) return asDTO({ erro: 'Nao autenticado' }, { status: 401 })

  const searchParams = query
  const dataParam = searchParams.data
  if (dataParam !== undefined && dataParam !== null) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dataParam)) throw new ValidationError('Formato de data inválido. Use YYYY-MM-DD.')
    parseCivilDate(dataParam)
  }
  const salon = await repo.salonById(salonId)
  if (!salon) return asDTO({ erro: 'Salao nao encontrado' }, { status: 404 })
  const now = new Date()
  const hoje = salon.timeZone ? instantToCivilDate(toInstant(now), toIanaTimeZone(salon.timeZone)) : now.toISOString().slice(0, 10)
  const data = parseLocalDateOnly(dataParam ?? hoje)
  const amanha = new Date(data)
  amanha.setUTCDate(amanha.getUTCDate() + 1)

  // Hardcoded até Fase 1.1 (horaAbertura/horaFechamento no Salon)
  const horaAbertura = '08:00'
  const horaFechamento = '20:00'

  const profissionais = await repo.professionals(salonId)

  const agendamentos = await repo.appointments({salonId,start:data,end:amanha})

  const slots = gerarSlots(horaAbertura, horaFechamento)

  const grade = profissionais.map(prof => {
    const agendDaProfissional = agendamentos
      .filter(a => a.profissionalId === prof.id)
      .map(a => {
        const dt = new Date(a.dataHora)
        const duracao = duracaoTotalAgendamento(a)
        const inicioMin = minutosDoDia(dt)
        return {
          id: a.id,
          slotInicio: inicioMin,
          slotFim: inicioMin + duracao,
          cliente: a.cliente.nome,
          ...(ctx && (ctx.role === 'gestor' || ctx.role === 'recepcionista') ? { clienteId: a.clienteId, clienteTelefone: a.cliente.telefone } : {}),
          servico: a.servico.nome,
          adicionais: a.adicionais.map((ad) => ad.adicional.nome),
          status: a.status,
          observacoes: a.observacoes,
          preco: a.servico.precoBase + a.adicionais.reduce((s, ad) => s + ad.adicional.preco, 0),
          duracaoMinutos: duracao,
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

  return asDTO({
    salon: salon.nome,
    data: dataExtenso,
    dataISO: formatDataAgendamento(data),
    slots,
    horaAbertura,
    horaFechamento,
    profissionais: grade,
  })

}
