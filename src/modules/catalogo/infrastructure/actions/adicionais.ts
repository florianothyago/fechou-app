
import type { Prisma } from '@prisma/client'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { DomainError } from '@/shared/errors/domain-errors'
import { asDTO } from './result'

export async function adicionais_GET(ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,routeParams:Record<string,string>,db:Prisma.TransactionClient){
  const salonId = ctx.salonId
  const adicionais = await db.adicional.findMany({
    where: { ativo: true, salonId },
    include: { reguas: { orderBy: { nome: 'asc' } } },
    orderBy: { nome: 'asc' },
  })
  return asDTO(adicionais.map(a => ({
    id: a.id,
    nome: a.nome,
    preco: a.preco,
    duracaoMinutos: a.duracaoMinutos,
    modoComissao: a.modoComissao,
    valorFixo: a.valorFixo,
    reguas: a.reguas.map(r => ({
      id: r.id,
      nome: r.nome,
      percentualA: r.percentualA,
      percentualB: r.percentualB,
      percentualC: r.percentualC,
    })),
  })))

}

export async function adicionais_POST(ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,routeParams:Record<string,string>,db:Prisma.TransactionClient){
  try {
    const body = input
    const { nome, preco, duracaoMinutos, modoComissao, valorFixo } = body
    if (!nome || preco === undefined) {
      return asDTO({ erro: 'nome e preco sao obrigatorios' }, { status: 400 })
    }
    if (!['herda', 'fixo', 'proprio'].includes(modoComissao)) {
      return asDTO({ erro: 'modoComissao invalido (herda, fixo ou proprio)' }, { status: 400 })
    }
    const salonId = ctx.salonId
    if (!salonId) return asDTO({ erro: 'Nao autenticado' }, { status: 401 })

    const adicional = await db.adicional.create({
      data: {
        salonId,
        nome,
        preco: Number(preco),
        duracaoMinutos: Number(duracaoMinutos) || 0,
        modoComissao: modoComissao || 'herda',
        valorFixo: Number(valorFixo) || 0,
        ativo: true,
      },
      include: { reguas: true },
    })
    return asDTO({
      id: adicional.id,
      nome: adicional.nome,
      preco: adicional.preco,
      duracaoMinutos: adicional.duracaoMinutos,
      modoComissao: adicional.modoComissao,
      valorFixo: adicional.valorFixo,
    }, { status: 201 })
  } catch (error) {
    if(error instanceof DomainError) throw error
    throw error
  }

}

export async function adicionais_PUT(ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,routeParams:Record<string,string>,db:Prisma.TransactionClient){
  try {
    const body = input
    const { id, nome, preco, duracaoMinutos, modoComissao, valorFixo } = body
    if (!id) return asDTO({ erro: 'id obrigatorio' }, { status: 400 })

    const salonId = ctx.salonId
    if (!salonId) return asDTO({ erro: 'Nao autenticado' }, { status: 401 })

    const data: Record<string, unknown> = {}
    if (nome !== undefined) data.nome = nome
    if (preco !== undefined) data.preco = Number(preco)
    if (duracaoMinutos !== undefined) data.duracaoMinutos = Number(duracaoMinutos)
    if (modoComissao !== undefined) {
      if (!['herda', 'fixo', 'proprio'].includes(modoComissao)) {
        return asDTO({ erro: 'modoComissao invalido' }, { status: 400 })
      }
      data.modoComissao = modoComissao
    }
    if (valorFixo !== undefined) data.valorFixo = Number(valorFixo)

    const existing = await db.adicional.findFirst({ where: { id, salonId } })
    if (!existing) return asDTO({ erro: 'Adicional nao encontrado' }, { status: 404 })
    const adicional = await db.adicional.update({ where: { id, salonId }, data })
    return asDTO({
      id: adicional.id,
      nome: adicional.nome,
      preco: adicional.preco,
      duracaoMinutos: adicional.duracaoMinutos,
      modoComissao: adicional.modoComissao,
      valorFixo: adicional.valorFixo,
    })
  } catch (error) {
    if(error instanceof DomainError) throw error
    throw error
  }

}

export async function adicionais_DELETE(ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,routeParams:Record<string,string>,db:Prisma.TransactionClient){
  try {
    const salonId = ctx.salonId
    if (!salonId) return asDTO({ erro: 'Nao autenticado' }, { status: 401 })

    const searchParams = query
    const id = searchParams.get('id')
    if (!id) return asDTO({ erro: 'id obrigatorio' }, { status: 400 })

    const existing = await db.adicional.findFirst({ where: { id, salonId } })
    if (!existing) return asDTO({ erro: 'Adicional nao encontrado' }, { status: 404 })

    await db.adicional.update({ where: { id, salonId }, data: { ativo: false } })
    return asDTO({ ok: true })
  } catch (error) {
    if(error instanceof DomainError) throw error
    throw error
  }

}
