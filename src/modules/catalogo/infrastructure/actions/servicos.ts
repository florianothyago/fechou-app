
import type { Prisma } from '@prisma/client'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { DomainError } from '@/shared/errors/domain-errors'
import { asDTO } from './result'

export async function servicos_GET(ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,routeParams:Record<string,string>,db:Prisma.TransactionClient){
  const salonId = ctx.salonId
  const servicos = await db.servico.findMany({
    where: { ativo: true, salonId },
    include: {
      upsells: {
        where:{adicional:{is:{salonId,ativo:true}}},
        include: { adicional: true },
        orderBy: { id: 'asc' },
      },
      reguas: { orderBy: { nome: 'asc' } },
    },
    orderBy: { nome: 'asc' },
  })
  return asDTO(servicos.map(s => ({
    id: s.id,
    nome: s.nome,
    precoBase: s.precoBase,
    duracaoMinutos: s.duracaoMinutos,
    upsells: s.upsells
      .filter(u => u.adicional && u.adicional.ativo)
      .map(u => ({
        id: u.adicional.id,
        nome: u.adicional.nome,
        preco: u.adicional.preco,
        duracaoMinutos: u.adicional.duracaoMinutos,
        modoComissao: u.adicional.modoComissao,
        valorFixo: u.adicional.valorFixo,
      })),
    reguas: s.reguas.map(r => ({
      id: r.id,
      nome: r.nome,
      percentualA: r.percentualA,
      percentualB: r.percentualB,
      percentualC: r.percentualC,
    })),
  })))

}

export async function servicos_POST(ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,routeParams:Record<string,string>,db:Prisma.TransactionClient){
  try {
    const body = input
    const { nome, precoBase, duracaoMinutos } = body
    if (!nome || precoBase === undefined || !duracaoMinutos) {
      return asDTO({ erro: 'nome, precoBase e duracaoMinutos sao obrigatorios' }, { status: 400 })
    }
    const salonId = ctx.salonId
    if (!salonId) return asDTO({ erro: 'Nao autenticado' }, { status: 401 })

    const servico = await db.servico.create({
      data: {
        salonId,
        nome,
        precoBase: Number(precoBase),
        duracaoMinutos: Number(duracaoMinutos),
        ativo: true,
      },
    })
    return asDTO({
      id: servico.id,
      nome: servico.nome,
      precoBase: servico.precoBase,
      duracaoMinutos: servico.duracaoMinutos,
    }, { status: 201 })
  } catch (error) {
    if(error instanceof DomainError) throw error
    throw error
  }

}

export async function servicos_PUT(ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,routeParams:Record<string,string>,db:Prisma.TransactionClient){
  try {
    const body = input
    const { id, nome, precoBase, duracaoMinutos } = body
    if (!id) return asDTO({ erro: 'id obrigatorio' }, { status: 400 })

    const salonId = ctx.salonId
    if (!salonId) return asDTO({ erro: 'Nao autenticado' }, { status: 401 })

    const data: Record<string, unknown> = {}
    if (nome !== undefined) data.nome = nome
    if (precoBase !== undefined) data.precoBase = Number(precoBase)
    if (duracaoMinutos !== undefined) data.duracaoMinutos = Number(duracaoMinutos)

    const existing = await db.servico.findFirst({ where: { id, salonId } })
    if (!existing) return asDTO({ erro: 'Servico nao encontrado' }, { status: 404 })
    const servico = await db.servico.update({ where: { id, salonId }, data })
    return asDTO({
      id: servico.id,
      nome: servico.nome,
      precoBase: servico.precoBase,
      duracaoMinutos: servico.duracaoMinutos,
    })
  } catch (error) {
    if(error instanceof DomainError) throw error
    throw error
  }

}

export async function servicos_DELETE(ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,routeParams:Record<string,string>,db:Prisma.TransactionClient){
  try {
    const salonId = ctx.salonId
    if (!salonId) return asDTO({ erro: 'Nao autenticado' }, { status: 401 })

    const searchParams = query
    const id = searchParams.get('id')
    if (!id) return asDTO({ erro: 'id obrigatorio' }, { status: 400 })

    const existing = await db.servico.findFirst({ where: { id, salonId } })
    if (!existing) return asDTO({ erro: 'Servico nao encontrado' }, { status: 404 })

    const pendentes = await db.agendamento.count({
      where: { servicoId: id, salonId, status: 'agendado' },
    })
    if (pendentes > 0) {
      return asDTO({ erro: `Servico tem ${pendentes} agendamento(s) pendente(s)` }, { status: 400 })
    }

    await db.servico.update({ where: { id, salonId }, data: { ativo: false } })
    return asDTO({ ok: true })
  } catch (error) {
    if(error instanceof DomainError) throw error
    throw error
  }

}
