import { DomainError } from '@/shared/errors/domain-errors'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import type { AgendaQuery,IAgendaReadRepository } from '../ports/IAgendaReadRepository'
import { asDTO } from './result'

export async function catalog(ctx: TenantRequestContext | null, query: AgendaQuery, repo: IAgendaReadRepository) {
const slug = query.slug ?? ''
  if(!slug)throw new DomainError('slug obrigatorio')
  const searchParams = query
  const profissionalIdQuery = searchParams.profissional

  const salon = await repo.salonBySlug(slug)

  if (!salon) {
    return asDTO({ erro: 'Salao nao encontrado' }, { status: 404 })
  }

  let profissionalDedicada: { id: string; nome: string } | null = null
  if (profissionalIdQuery) {
    const prof = await repo.professional(salon.id, profissionalIdQuery)
    if (prof) {
      profissionalDedicada = {id:prof.id,nome:prof.nome}
    }
  }

  const [profissionais, servicos] = await Promise.all([
    repo.professionals(salon.id),
    repo.services(salon.id),
  ])

  return asDTO({
    id: salon.id,
    nome: salon.nome,
    slug: salon.slug,
    horaAbertura: salon.horaAbertura,
    horaFechamento: salon.horaFechamento,
    profissionais: profissionais.map(({id,nome}) => ({id,nome})),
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
