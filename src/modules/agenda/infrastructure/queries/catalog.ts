import { db } from '@/lib/db'
import { temSobreposicao } from '@/lib/calcDisponibilidade'
import { Prisma } from '@prisma/client'
import { formatHoraAgendamento, parseLocalDateTime, parseLocalDateOnly } from '@/lib/agenda-time'
import { OCCUPIED_APPOINTMENT_STATUSES } from '@/lib/agenda-status'
import { duracaoTotalAgendamento } from '@/lib/agenda-duration'
import { withSerializableRetry } from '@/lib/prisma-retry'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { asDTO } from './result'
import { DomainError } from '@/shared/errors/domain-errors'

export async function catalog(ctx: TenantRequestContext | null, query: URLSearchParams) {
const slug = query.get('slug') ?? ''
  if(!slug)throw new DomainError('slug obrigatorio')
  const searchParams = query
  const profissionalIdQuery = searchParams.get('profissional')

  const salon = await db.salon.findUnique({
    where: { slug },
  })

  if (!salon) {
    return asDTO({ erro: 'Salao nao encontrado' }, { status: 404 })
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

  return asDTO({
    id: salon.id,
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
