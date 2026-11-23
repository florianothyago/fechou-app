import { isDeepStrictEqual } from 'node:util'
import type { Prisma } from '@prisma/client'
import type { PrismaCadastroImportacao } from '@/modules/catalogo/infrastructure/PrismaCadastroImportacao'
import { salvarEscalaNaTransacao } from '@/modules/identidade/infrastructure/PrismaEscalaRepository'
import { salvarRegraRepasseNaTransacao } from '@/modules/financeiro/infrastructure/PrismaRepassesV3'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { chave, interpretar, type Linha, type Planilha } from './planilhas'

type Cadastro = Awaited<ReturnType<PrismaCadastroImportacao['ler']>>
type Planilhas = Parameters<typeof interpretar>[0]

function porChave<T>(linhas: T[], chaveDaLinha: (linha: T) => string) {
  const grupos = new Map<string, T[]>()
  for (const linha of linhas) {
    const id = chaveDaLinha(linha)
    if (!id) continue
    const grupo = grupos.get(id)
    if (grupo) grupo.push(linha)
    else grupos.set(id, [linha])
  }
  return grupos
}

function duplicados<T extends { linha: Linha }>(grupos: Map<string, T[]>, erro: string) {
  for (const grupo of grupos.values()) {
    if (grupo.length < 2) continue
    for (const { linha } of grupo) {
      const outras = grupo.filter(item => item.linha !== linha).map(item => item.linha.numero)
      linha.erros.push(`${erro}. Confira também a linha ${outras.join(', ')}.`)
    }
  }
}

function unico<T>(grupo: T[] | undefined, linha: Linha, erro: string) {
  if (grupo && grupo.length > 1) linha.erros.push(erro)
  return grupo?.length === 1 ? grupo[0] : undefined
}

function bateDados(atual: { nome: string }, dados: { nome: string }) {
  return Object.entries(dados).every(([campo, valor]) =>
    campo === 'nome' ? chave(atual.nome) === chave(dados.nome) : isDeepStrictEqual(atual[campo as keyof typeof atual], valor))
}

export function conferirCadastro(planilhas: Planilhas, cadastro: Cadastro) {
  const entrada = interpretar(planilhas, cadastro.horarios, cadastro.salao)
  const reguas = porChave(entrada.reguas, item => chave(item.linha.nome))
  const servicos = porChave(entrada.servicos, item => chave(item.linha.nome))
  const profissionais = porChave(entrada.profissionais, item => chave(item.linha.nome))
  const nomes = <T extends { nome: string }>(itens: T[]) => porChave(itens, item => chave(item.nome))

  duplicados(reguas, 'Nome duplicado na planilha')
  duplicados(servicos, 'Nome duplicado na planilha')
  duplicados(profissionais, 'Nome duplicado na planilha')
  duplicados(porChave(entrada.profissionais, item => item.apelido), 'Apelido de link repetido na planilha')

  const reguasExistentes = nomes(cadastro.reguas)
  const servicosExistentes = nomes(cadastro.servicos)
  const profissionaisExistentes = nomes(cadastro.profissionais)
  const adicionaisExistentes = nomes(cadastro.adicionais)
  const apelidosExistentes = porChave(cadastro.profissionais, item => chave(item.apelido ?? ''))

  const regras = entrada.reguas.map(item => {
    const atual = unico(reguasExistentes.get(chave(item.linha.nome)), item.linha, 'Nome duplicado entre as réguas já cadastradas.')
    if (atual?.salonId === null) {
      item.linha.erros.push('Régua legada sem salão. Selecione uma régua do salão em Cadastros.')
    }
    if (atual && item.dados && !bateDados(atual, item.dados)) {
      item.linha.erros.push('A régua já cadastrada tem percentuais diferentes. Confira em Cadastros.')
    }
    return { ...item, atual }
  })
  const regrasPorNome = porChave(regras, item => chave(item.linha.nome))

  // As colunas nos dois arquivos descrevem o mesmo vínculo. Uma indicação em qualquer lado o inclui.
  const vinculos = new Map(entrada.profissionais.map(item => [item, new Set(item.servicos)]))
  const ofertas = entrada.servicos.map(item => {
    const { linha } = item
    const nome = chave(linha.nome)
    const atual = unico(servicosExistentes.get(nome), linha, 'Nome duplicado entre os serviços já cadastrados.')
    if (atual && item.dados && !bateDados(atual, item.dados)) {
      linha.erros.push('O serviço já cadastrado tem dados diferentes. Confira em Cadastros.')
    }

    const reguasDaPlanilha = regrasPorNome.get(item.regua)
    const planejada = unico(reguasDaPlanilha, linha, `Régua "${item.regua}" duplicada na planilha.`)
    const reguaExistente = reguasDaPlanilha ? planejada?.atual : unico(
      reguasExistentes.get(item.regua), linha, `Régua "${item.regua}" duplicada em Cadastros.`,
    )
    const reguaValida = planejada
      ? !planejada.linha.erros.length && !!planejada.dados
      : reguaExistente && Math.round(reguaExistente.percentualA * 100) +
        Math.round(reguaExistente.percentualB * 100) + Math.round(reguaExistente.percentualC * 100) === 10000
    if (!item.regua) linha.erros.push('Serviço sem régua. Informe o nome da régua.')
    else if (reguaExistente?.salonId === null) {
      linha.erros.push(`Régua legada sem salão ("${item.regua}"). Use uma régua do salão.`)
    } else if (reguaExistente?.servicoId && reguaExistente.servicoId !== atual?.id) {
      linha.erros.push(`Régua exclusiva de outro serviço ("${item.regua}"). Use uma régua compartilhada ou deste serviço.`)
    } else if (!reguaValida) linha.erros.push(`Régua "${item.regua}" ausente, inválida ou com soma diferente de 100%.`)
    const ligacoes = [...(atual?.reguas.map(r => r.id) ?? []), ...(atual?.reguasCompartilhadas.map(r => r.reguaId) ?? [])]
    if (ligacoes.some(id => id !== reguaExistente?.id)) {
      linha.erros.push('O serviço já está ligado a outra régua. Confira em Cadastros.')
    }

    for (const referencia of item.profissionais) {
      const grupo = profissionais.get(referencia)
      if (grupo?.length === 1) vinculos.get(grupo[0])!.add(nome)
      else linha.erros.push(`Profissional "${referencia}" ausente ou com nome duplicado na planilha.`)
    }
    const adicionais = item.adicionais.flatMap(referencia => {
      const encontrado = unico(adicionaisExistentes.get(referencia), linha, `Adicional "${referencia}" tem nome duplicado em Cadastros.`)
      if (!adicionaisExistentes.has(referencia)) linha.erros.push(`Adicional "${referencia}" precisa estar ativo em Cadastros.`)
      return encontrado && !atual?.upsells.some(link => link.adicionalId === encontrado.id) ? [encontrado.id] : []
    })
    return { ...item, atual, ligarRegua: !ligacoes.length, reguaExistente, ligarAdicionais: adicionais }
  })

  const equipe = entrada.profissionais.map(item => {
    const { linha } = item
    const atual = unico(profissionaisExistentes.get(chave(linha.nome)), linha, 'Nome duplicado entre as profissionais já cadastradas.')
    if (apelidosExistentes.get(item.apelido)?.some(dona => dona.id !== atual?.id)) {
      linha.erros.push('Apelido de link repetido em Cadastros.')
    }
    const nomesServicos = [...vinculos.get(item)!]
    const servicosAtivos = nomesServicos.flatMap(nome => {
      const grupo = servicos.get(nome)
      if (grupo?.length !== 1) linha.erros.push(`Serviço "${nome}" ausente ou com nome duplicado na planilha.`)
      return grupo?.length === 1 && grupo[0].dados?.ativo ? [nome] : []
    })
    if (!servicosAtivos.length) linha.erros.push('Profissional sem serviço ativo.')
    if (atual && item.dados && (
      !atual.ativo || !bateDados(atual, item.dados) ||
      !isDeepStrictEqual(atual.escalas, item.escala) || !isDeepStrictEqual(atual.regraRepasse, item.repasse)
    )) {
      linha.erros.push('A profissional já cadastrada tem dados, escala ou repasse diferentes. Confira em Cadastros.')
    }
    return { ...item, atual, servicos: nomesServicos }
  })

  return { linhas: entrada.linhas, regras, ofertas, equipe }
}

type Conferencia = ReturnType<typeof conferirCadastro>
const categorias: Record<Planilha, string> = {
  reguas: 'Régua', servicos: 'Serviço', profissionais: 'Profissional',
}
const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const pontos = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })
const visual = (texto: string) => texto.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ')
const referencia = (linha: Linha) =>
  `${categorias[linha.tipo]} · linha ${linha.numero}${linha.nome ? ` · ${visual(linha.nome)}` : ''}`

export function formatarRelatorio(plano: Conferencia) {
  const { linhas, regras, ofertas, equipe } = plano
  const rejeitadas = linhas.filter(linha => linha.erros.length)
  const aceitas = linhas.length - rejeitadas.length
  const status = (atual: unknown) => atual ? 'já cadastrado' : 'novo'
  const vinculos = (nomes: string[]) => nomes.map(nome => visual(nome)).join(', ') || '—'
  const detalhes = [
    ...regras.filter(item => !item.linha.erros.length && item.dados).map(({ linha, dados, atual }) =>
      `${referencia(linha)} · ${status(atual)} · salão ${pontos.format(dados!.percentualA)}% / produto ${pontos.format(dados!.percentualB)}% / execução ${pontos.format(dados!.percentualC)}%`),
    ...ofertas.filter(item => !item.linha.erros.length && item.dados).map(item => {
      const dados = item.dados!
      const profissionais = equipe.filter(p => p.servicos.includes(chave(item.linha.nome))).map(p => p.linha.nome)
      const nomeRegua = regras.find(r => chave(r.linha.nome) === item.regua)?.linha.nome ?? item.reguaExistente?.nome ?? item.regua
      const fotos = item.fotos.length
        ? ` · arquivos de foto ${vinculos(item.fotos)} (autorização na planilha: ${item.autorizacaoFotos ? 'sim' : 'não'})`
        : ''
      return `${referencia(item.linha)} · ${status(item.atual)} · ${reais.format(dados.precoBase)} · ${dados.duracaoMinutos} min · ${dados.ativo ? 'ativo' : 'inativo'} · régua ${visual(nomeRegua)} · equipe da planilha ${vinculos(profissionais)}${fotos}`
    }),
    ...equipe.filter(item => !item.linha.erros.length && item.dados).map(item =>
      `${referencia(item.linha)} · ${status(item.atual)} · ${item.dados!.tipoVinculo} · serviços ${vinculos(ofertas.filter(s => item.servicos.includes(chave(s.linha.nome))).map(s => s.linha.nome))}`),
  ]
  return [
    `Conferência das planilhas — ${aceitas} linha(s) aceita(s), ${rejeitadas.length} com erro(s)`,
    '', 'Linhas aceitas na conferência individual',
    ...(detalhes.length ? detalhes : ['Nenhuma.']),
    '', 'Erros por linha',
    ...(rejeitadas.length ? rejeitadas.flatMap(linha => linha.erros.map(erro => `${referencia(linha)} · ${visual(erro)}`)) : ['Nenhum.']),
  ].join('\n')
}

export async function gravarCadastro(
  tx: Prisma.TransactionClient,
  ctx: TenantRequestContext,
  repositorio: PrismaCadastroImportacao,
  plano: Conferencia,
) {
  return repositorio.gravar(async catalogo => {
    const reguas = new Map<string, string>()
    const servicos = new Map<string, string>()
    const novos = { reguas: 0, servicos: 0, profissionais: 0, vinculos: 0 }
    for (const item of plano.regras) {
      const registro = item.atual ?? await catalogo.insertRule({ tipo: 'servico', id: '' }, item.dados!)
      reguas.set(chave(item.linha.nome), registro.id)
      if (!item.atual) novos.reguas += 1
    }
    for (const item of plano.ofertas) {
      const registro = item.atual ?? await catalogo.insertService(item.dados!)
      servicos.set(chave(item.linha.nome), registro.id)
      if (!item.atual) novos.servicos += 1
      if (item.ligarRegua) {
        await repositorio.vincularRegua(reguas.get(item.regua) ?? item.reguaExistente!.id, registro.id)
        novos.vinculos += 1
      }
      for (const adicionalId of item.ligarAdicionais) {
        await catalogo.linkUpsell(registro.id, adicionalId)
        novos.vinculos += 1
      }
    }
    for (const item of plano.equipe) {
      const pessoa = item.atual ?? await catalogo.insertProfessional(item.dados!)
      const anteriores = new Set(item.atual?.servicosHabilitados.map(link => link.servicoId))
      const vincular = item.servicos.map(nome => servicos.get(nome)!).filter(id => !anteriores.has(id))
      await repositorio.vincularServicos(pessoa.id, vincular)
      novos.vinculos += vincular.length
      if (!item.atual) {
        novos.profissionais += 1
        if (item.repasse) await salvarRegraRepasseNaTransacao(tx, ctx, pessoa.id, item.repasse)
        await salvarEscalaNaTransacao(tx, ctx, pessoa.id, item.escala)
      }
    }
    return novos
  })
}
