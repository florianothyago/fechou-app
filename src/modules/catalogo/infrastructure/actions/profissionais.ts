
import type { Prisma } from '@prisma/client'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { DomainError } from '@/shared/errors/domain-errors'
import { asDTO } from './result'

export async function profissionais_GET(ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,routeParams:Record<string,string>,db:Prisma.TransactionClient){
  const salonId = ctx.salonId
  const profs = await db.profissional.findMany({
    where: { ativo: true, salonId },
    orderBy: { nome: 'asc' },
  })
  return asDTO(profs.map(p => ({
    id: p.id,
    nome: p.nome,
    tipoVinculo: p.tipoVinculo,
    geraFinanceiro: p.geraFinanceiro,
    aluguelMensal: p.aluguelMensal,
  })))

}

export async function profissionais_POST(ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,routeParams:Record<string,string>,db:Prisma.TransactionClient){
  try {
    const body = input
    const { nome, tipoVinculo, aluguelMensal } = body
    if (!nome || !tipoVinculo) {
      return asDTO({ erro: 'nome e tipoVinculo sao obrigatorios' }, { status: 400 })
    }
    if (!['comissionada', 'sublocada'].includes(tipoVinculo)) {
      return asDTO({ erro: 'tipoVinculo invalido (comissionada ou sublocada)' }, { status: 400 })
    }
    const salonId = ctx.salonId
    if (!salonId) return asDTO({ erro: 'Nao autenticado' }, { status: 401 })

    const geraFinanceiro = tipoVinculo === 'comissionada'

    const prof = await db.profissional.create({
      data: {
        salonId,
        nome,
        tipoVinculo,
        geraFinanceiro,
        aluguelMensal: aluguelMensal || 0,
        ativo: true,
      },
    })
    return asDTO({
      id: prof.id,
      nome: prof.nome,
      tipoVinculo: prof.tipoVinculo,
      geraFinanceiro: prof.geraFinanceiro,
      aluguelMensal: prof.aluguelMensal,
    }, { status: 201 })
  } catch (error) {
    if(error instanceof DomainError) throw error
    throw error
  }

}

export async function profissionais_PUT(ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,routeParams:Record<string,string>,db:Prisma.TransactionClient){
  try {
    const body = input
    const { id, nome, tipoVinculo, aluguelMensal } = body
    if (!id) return asDTO({ erro: 'id obrigatorio' }, { status: 400 })

    const salonId = ctx.salonId
    if (!salonId) return asDTO({ erro: 'Nao autenticado' }, { status: 401 })

    const data: Record<string, unknown> = {}
    if (nome !== undefined) data.nome = nome
    if (tipoVinculo !== undefined) {
      if (!['comissionada', 'sublocada'].includes(tipoVinculo)) {
        return asDTO({ erro: 'tipoVinculo invalido' }, { status: 400 })
      }
      data.tipoVinculo = tipoVinculo
      data.geraFinanceiro = tipoVinculo === 'comissionada'
    }
    if (aluguelMensal !== undefined) data.aluguelMensal = aluguelMensal

    const existing = await db.profissional.findFirst({ where: { id, salonId } })
    if (!existing) return asDTO({ erro: 'Profissional nao encontrado' }, { status: 404 })
    const prof = await db.profissional.update({ where: { id, salonId }, data })
    return asDTO({
      id: prof.id,
      nome: prof.nome,
      tipoVinculo: prof.tipoVinculo,
      geraFinanceiro: prof.geraFinanceiro,
      aluguelMensal: prof.aluguelMensal,
    })
  } catch (error) {
    if(error instanceof DomainError) throw error
    throw error
  }

}

export async function profissionais_DELETE(ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,routeParams:Record<string,string>,db:Prisma.TransactionClient){
  try {
    const salonId = ctx.salonId
    if (!salonId) return asDTO({ erro: 'Nao autenticado' }, { status: 401 })

    const searchParams = query
    const id = searchParams.get('id')
    if (!id) return asDTO({ erro: 'id obrigatorio' }, { status: 400 })

    const existing = await db.profissional.findFirst({ where: { id, salonId } })
    if (!existing) return asDTO({ erro: 'Profissional nao encontrado' }, { status: 404 })

    // Verifica se tem agendamentos pendentes
    const pendentes = await db.agendamento.count({
      where: { profissionalId: id, salonId, status: 'agendado' },
    })
    if (pendentes > 0) {
      return asDTO({ erro: `Profissional tem ${pendentes} agendamento(s) pendente(s)` }, { status: 400 })
    }

    await db.profissional.update({ where: { id, salonId }, data: { ativo: false } })
    return asDTO({ ok: true })
  } catch (error) {
    if(error instanceof DomainError) throw error
    throw error
  }

}
