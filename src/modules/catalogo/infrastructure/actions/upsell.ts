
import type { Prisma } from '@prisma/client'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { DomainError } from '@/shared/errors/domain-errors'
import { asDTO } from './result'

export async function upsell_POST(ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,routeParams:Record<string,string>,db:Prisma.TransactionClient){
  try {
    const body = input
    const { servicoId, adicionalId, nome, preco, duracaoMinutos, modoComissao, valorFixo } = body

    if (!servicoId) return asDTO({ erro: 'servicoId obrigatorio' }, { status: 400 })

    const salonId = ctx.salonId
    if (!salonId) return asDTO({ erro: 'Nao autenticado' }, { status: 401 })

    const servico = await db.servico.findFirst({ where: { id: servicoId, salonId, ativo:true } })
    if (!servico) return asDTO({ erro: 'Servico nao encontrado' }, { status: 404 })

    // Se passou adicionalId, vincula existente
    if (adicionalId) {
      if(!await db.adicional.findFirst({where:{id:adicionalId,salonId,ativo:true}}))throw new DomainError('Adicional nao encontrado','NOT_FOUND',404)
      const existe = await db.servicoAdicional.findUnique({
        where: { servicoId_adicionalId: { servicoId, adicionalId } },
      })
      if (existe) return asDTO({ erro: 'Upsell ja vinculado a este servico' }, { status: 409 })

      const vinculo = await db.servicoAdicional.create({
        data: { servicoId, adicionalId },
        include: { adicional: true },
      })
      return asDTO({
        id: vinculo.adicional.id,
        nome: vinculo.adicional.nome,
        preco: vinculo.adicional.preco,
        duracaoMinutos: vinculo.adicional.duracaoMinutos,
        modoComissao: vinculo.adicional.modoComissao,
        valorFixo: vinculo.adicional.valorFixo,
      }, { status: 201 })
    }

    // Se passou dados do adicional, cria novo e vincula
    if (!nome || preco === undefined) {
      return asDTO({ erro: 'adicionalId ou (nome + preco) sao obrigatorios' }, { status: 400 })
    }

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
    })

    await db.servicoAdicional.create({
      data: { servicoId, adicionalId: adicional.id },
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

export async function upsell_DELETE(ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,routeParams:Record<string,string>,db:Prisma.TransactionClient){
  try {
    const searchParams = query
    const servicoId = searchParams.get('servicoId')
    const adicionalId = searchParams.get('adicionalId')
    if (!servicoId || !adicionalId) {
      return asDTO({ erro: 'servicoId e adicionalId obrigatorios' }, { status: 400 })
    }

    const salonId = ctx.salonId
    if (!salonId) return asDTO({ erro: 'Nao autenticado' }, { status: 401 })

    const servico = await db.servico.findFirst({ where: { id: servicoId, salonId, ativo:true } })
    if (!servico) return asDTO({ erro: 'Servico nao encontrado' }, { status: 404 })

    if(!await db.adicional.findFirst({where:{id:adicionalId,salonId}}))throw new DomainError('Adicional nao encontrado','NOT_FOUND',404)
    await db.servicoAdicional.delete({
      where: { servicoId_adicionalId: { servicoId, adicionalId } },
    })
    return asDTO({ ok: true })
  } catch (error) {
    if(error instanceof DomainError) throw error
    throw error
  }

}
