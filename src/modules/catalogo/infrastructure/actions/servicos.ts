import { obterArmazenamentoDeFotos } from '../obterArmazenamentoDeFotos'
import type { CatalogoId,ServicoInput } from '../../application/ports/CatalogoContracts'

import type { TenantRequestContext } from '@/shared/http/tenant-context'
import type { Prisma } from '@prisma/client'
import { asDTO } from './result'

export async function servicos_GET(ctx:TenantRequestContext,db:Prisma.TransactionClient,incluirInativos=false){
  const storage = obterArmazenamentoDeFotos('leitura')
  const salonId = ctx.salonId
  const servicos = await db.servico.findMany({
    where: { ...(incluirInativos?{}:{ativo:true}), salonId },
    include: {
      fotos:{where:{salonId,removidaEm:null},orderBy:{ordem:'asc'}},
      profissionaisHabilitados:{where:{salonId,profissional:{salonId,ativo:true}},include:{profissional:{select:{id:true,nome:true}}}},
      reguasCompartilhadas:{where:{salonId},include:{regua:true}},
      upsells: {
        where:{adicional:{is:{salonId,ativo:true}}},
        include: { adicional: true },
        orderBy: { id: 'asc' },
      },
      reguas: { orderBy: { nome: 'asc' } },
    },
    orderBy: { nome: 'asc' },
  })
  return asDTO(await Promise.all(servicos.map(async s => ({
    ativo:s.ativo,
    id: s.id,
    nome: s.nome,
    categoria:s.categoria,descricaoVitrine:s.descricaoVitrine,
    fotos:(await Promise.all((s.fotos??[]).map(async f=>({id:f.id,url:await storage.url(f.caminho),ordem:f.ordem})))).filter(f=>f.url!==null),
    profissionais:(s.profissionaisHabilitados??[]).map(x=>x.profissional),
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
    reguas: [...new Map([...s.reguas,...(s.reguasCompartilhadas??[]).map(x=>x.regua)].map(r=>[r.id,r])).values()].map(r => ({
      id: r.id,
      nome: r.nome,
      percentualA: r.percentualA,
      percentualB: r.percentualB,
      percentualC: r.percentualC,
    })),
  }))))

}

export async function servicos_POST(ctx:TenantRequestContext,input:ServicoInput,db:Prisma.TransactionClient){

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

}

export async function servicos_PUT(ctx:TenantRequestContext,input:ServicoInput,db:Prisma.TransactionClient){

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

}

export async function servicos_DELETE(ctx:TenantRequestContext,input:CatalogoId,db:Prisma.TransactionClient){

    const salonId = ctx.salonId
    if (!salonId) return asDTO({ erro: 'Nao autenticado' }, { status: 401 })

    const id = input.id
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

}
