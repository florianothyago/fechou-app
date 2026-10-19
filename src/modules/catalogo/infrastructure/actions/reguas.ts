
import type { Prisma } from '@prisma/client'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { DomainError } from '@/shared/errors/domain-errors'
import { asDTO } from './result'

export async function reguas_GET(ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,routeParams:Record<string,string>,db:Prisma.TransactionClient){
  const salonId = ctx.salonId
  const [reguasServico, reguasAdicional] = await Promise.all([
    db.reguaComissao.findMany({
      where: { servico: { salonId } },
      include: { servico: { select: { id: true, nome: true } } },
      orderBy: { nome: 'asc' },
    }),
    db.reguaComissaoAdicional.findMany({
      where: { adicional: { salonId } },
      include: { adicional: { select: { id: true, nome: true } } },
      orderBy: { nome: 'asc' },
    }),
  ])

  return asDTO({
    servicos: reguasServico.map(r => ({
      id: r.id,
      nome: r.nome,
      tipo: 'servico',
      tipoId: r.servicoId,
      tipoNome: r.servico.nome,
      percentualA: r.percentualA,
      percentualB: r.percentualB,
      percentualC: r.percentualC,
    })),
    adicionais: reguasAdicional.map(r => ({
      id: r.id,
      nome: r.nome,
      tipo: 'adicional',
      tipoId: r.adicionalId,
      tipoNome: r.adicional.nome,
      percentualA: r.percentualA,
      percentualB: r.percentualB,
      percentualC: r.percentualC,
    })),
  })

}

export async function reguas_POST(ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,routeParams:Record<string,string>,db:Prisma.TransactionClient){
  try {
    const salonId = ctx.salonId
    if (!salonId) return asDTO({ erro: 'Nao autenticado' }, { status: 401 })
    const body = input
    const { tipo, tipoId, nome, percentualA, percentualB, percentualC } = body
    if (!tipo || !tipoId || !nome || percentualA === undefined || percentualB === undefined || percentualC === undefined) {
      return asDTO({ erro: 'tipo, tipoId, nome e os 3 percentuais sao obrigatorios' }, { status: 400 })
    }
    if (Math.abs(Number(percentualA) + Number(percentualB) + Number(percentualC) - 100) > 0.0100000001) {
      return asDTO({ erro: 'A soma dos percentuais deve ser 100%' }, { status: 400 })
    }

    if (tipo === 'servico') {
      const servico = await db.servico.findFirst({ where: { id: tipoId, salonId } })
      if (!servico) return asDTO({ erro: 'Servico nao encontrado' }, { status: 404 })

      const regua = await db.reguaComissao.create({
        data: {
          servicoId: tipoId,
          nome,
          percentualA: Number(percentualA),
          percentualB: Number(percentualB),
          percentualC: Number(percentualC),
        },
      })
      return asDTO({
        id: regua.id, nome: regua.nome, tipo: 'servico', tipoNome: servico.nome,
        percentualA: regua.percentualA, percentualB: regua.percentualB, percentualC: regua.percentualC,
      }, { status: 201 })
    } else if (tipo === 'adicional') {
      const adicional = await db.adicional.findFirst({ where: { id: tipoId, salonId } })
      if (!adicional) return asDTO({ erro: 'Adicional nao encontrado' }, { status: 404 })

      const regua = await db.reguaComissaoAdicional.create({
        data: {
          adicionalId: tipoId,
          nome,
          percentualA: Number(percentualA),
          percentualB: Number(percentualB),
          percentualC: Number(percentualC),
        },
      })
      return asDTO({
        id: regua.id, nome: regua.nome, tipo: 'adicional', tipoNome: adicional.nome,
        percentualA: regua.percentualA, percentualB: regua.percentualB, percentualC: regua.percentualC,
      }, { status: 201 })
    } else {
      return asDTO({ erro: 'tipo invalido (servico ou adicional)' }, { status: 400 })
    }
  } catch (error) {
    if(error instanceof DomainError) throw error
    throw error
  }

}

export async function reguas_PUT(ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,routeParams:Record<string,string>,db:Prisma.TransactionClient){
  try {
    const salonId = ctx.salonId
    if (!salonId) return asDTO({ erro: 'Nao autenticado' }, { status: 401 })

    const body = input
    const { id, tipo, nome, percentualA, percentualB, percentualC } = body
    if (!id || !tipo) return asDTO({ erro: 'id e tipo sao obrigatorios' }, { status: 400 })

    if (percentualA !== undefined || percentualB !== undefined || percentualC !== undefined) {
      const a = percentualA ?? 0
      const b = percentualB ?? 0
      const c = percentualC ?? 0
      if (Math.abs(Number(a) + Number(b) + Number(c) - 100) > 0.0100000001) {
        return asDTO({ erro: 'A soma dos percentuais deve ser 100%' }, { status: 400 })
      }
    }

    const data: Record<string, unknown> = {}
    if (nome !== undefined) data.nome = nome
    if (percentualA !== undefined) data.percentualA = Number(percentualA)
    if (percentualB !== undefined) data.percentualB = Number(percentualB)
    if (percentualC !== undefined) data.percentualC = Number(percentualC)

    if (tipo === 'servico') {
      const existing = await db.reguaComissao.findFirst({
        where: { id, servico: { salonId } },
      })
      if (!existing) return asDTO({ erro: 'Regua nao encontrada' }, { status: 404 })

      const regua = await db.reguaComissao.update({ where: { id }, data })
      return asDTO({ id: regua.id, nome: regua.nome, tipo: 'servico', percentualA: regua.percentualA, percentualB: regua.percentualB, percentualC: regua.percentualC })
    } else if (tipo === 'adicional') {
      const existing = await db.reguaComissaoAdicional.findFirst({
        where: { id, adicional: { salonId } },
      })
      if (!existing) return asDTO({ erro: 'Regua nao encontrada' }, { status: 404 })

      const regua = await db.reguaComissaoAdicional.update({ where: { id }, data })
      return asDTO({ id: regua.id, nome: regua.nome, tipo: 'adicional', percentualA: regua.percentualA, percentualB: regua.percentualB, percentualC: regua.percentualC })
    } else {
      return asDTO({ erro: 'tipo invalido' }, { status: 400 })
    }
  } catch (error) {
    if(error instanceof DomainError) throw error
    throw error
  }

}

export async function reguas_DELETE(ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,routeParams:Record<string,string>,db:Prisma.TransactionClient){
  try {
    const salonId = ctx.salonId
    if (!salonId) return asDTO({ erro: 'Nao autenticado' }, { status: 401 })

    const searchParams = query
    const id = searchParams.get('id')
    const tipo = searchParams.get('tipo')
    if (!id || !tipo) return asDTO({ erro: 'id e tipo sao obrigatorios' }, { status: 400 })

    if (tipo === 'servico') {
      const existing = await db.reguaComissao.findFirst({
        where: { id, servico: { salonId } },
      })
      if (!existing) return asDTO({ erro: 'Regua nao encontrada' }, { status: 404 })

      await db.reguaComissao.delete({ where: { id } })
    } else if (tipo === 'adicional') {
      const existing = await db.reguaComissaoAdicional.findFirst({
        where: { id, adicional: { salonId } },
      })
      if (!existing) return asDTO({ erro: 'Regua nao encontrada' }, { status: 404 })

      await db.reguaComissaoAdicional.delete({ where: { id } })
    } else {
      return asDTO({ erro: 'tipo invalido' }, { status: 400 })
    }
    return asDTO({ ok: true })
  } catch (error) {
    if(error instanceof DomainError) throw error
    throw error
  }

}
