import type { CatalogoId,ProfissionalInput } from '../../application/ports/CatalogoContracts'

import type { TenantRequestContext } from '@/shared/http/tenant-context'
import type { Prisma } from '@prisma/client'
import { asDTO } from './result'

export async function profissionais_GET(ctx:TenantRequestContext,db:Prisma.TransactionClient,incluirInativos=false){
  const salonId = ctx.salonId
  const profs = await db.profissional.findMany({
    where: { ...(incluirInativos?{}:{ativo:true}), salonId },
    include:{salon:{select:{slug:true}},servicosHabilitados:{where:{salonId,servico:{salonId,ativo:true}},select:{servicoId:true}},regraRepasse:true,usuarios:{where:{salonId},select:{id:true}}},
    orderBy: { nome: 'asc' },
  })
  return asDTO(profs.map(p => ({
    apelido:p.apelido??null,linkPessoal:p.apelido?`/${p.salon.slug}/${p.apelido}`:`/${p.salon?.slug??''}/agendar?profissional=${p.id}`,
    whatsapp:p.whatsapp??null,especialidade:p.especialidade??null,chavePix:p.chavePix??null,servicoIds:(p.servicosHabilitados??[]).map(x=>x.servicoId),
    regraRepasse:p.regraRepasse?{frequencia:p.regraRepasse.frequencia,diaSemana:p.regraRepasse.diaSemana,hora:p.regraRepasse.hora,diasMes:p.regraRepasse.diasMes??[]}:null,
    acesso:{status:p.usuarios?.length?'usa_app':p.conviteExpiraEm&&p.conviteExpiraEm>new Date()?'convite_enviado':'sem_acesso',conviteExpiraEm:p.usuarios?.length?null:p.conviteExpiraEm?.toISOString()??null},
    ativo:p.ativo,
    id: p.id,
    nome: p.nome,
    tipoVinculo: p.tipoVinculo,
    geraFinanceiro: p.geraFinanceiro,
    aluguelMensal: p.aluguelMensal,
    aluguelVencimentoDia:p.aluguelVencimentoDia,
  })))

}

export async function profissionais_POST(ctx:TenantRequestContext,input:ProfissionalInput,db:Prisma.TransactionClient){

    const body = input
    const { nome, tipoVinculo, aluguelMensal } = body
    if (!nome || !tipoVinculo) {
      return asDTO({ erro: 'nome e tipoVinculo sao obrigatorios' }, { status: 400 })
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

}

export async function profissionais_PUT(ctx:TenantRequestContext,input:ProfissionalInput,db:Prisma.TransactionClient){

    const body = input
    const { id, nome, tipoVinculo, aluguelMensal } = body
    if (!id) return asDTO({ erro: 'id obrigatorio' }, { status: 400 })

    const salonId = ctx.salonId
    if (!salonId) return asDTO({ erro: 'Nao autenticado' }, { status: 401 })

    const data: Record<string, unknown> = {}
    if (nome !== undefined) data.nome = nome
    if (tipoVinculo !== undefined) {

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

}

export async function profissionais_DELETE(ctx:TenantRequestContext,input:CatalogoId,db:Prisma.TransactionClient){

    const salonId = ctx.salonId
    if (!salonId) return asDTO({ erro: 'Nao autenticado' }, { status: 401 })

    const id = input.id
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

}
