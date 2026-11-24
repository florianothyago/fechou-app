import { readFile } from 'node:fs/promises'
import { basename } from 'node:path'
import { ValidationError } from '@/shared/errors/domain-errors'
import { prepareProfessionalWrite, prepareServiceWrite, validateCatalogCommand } from '@/modules/catalogo'
import { validarEscala, validarEscalaNoSalao } from '@/modules/identidade/application/escala'
import { validarRegraRepasse } from '@/modules/financeiro/application/use-cases/RepassesV3'

const colunas = {
  reguas: 'nome;salao_pct;produto_pct;execucao_pct;observacao',
  servicos: 'nome;categoria;preco;duracao;descricao_vitrine;regua;profissionais;adicionais;fotos;autorizacao_fotos;ativo;observacao',
  profissionais: 'nome;apelido_link;whatsapp;email_acesso;especialidade;vinculo;aluguel_mensal;aluguel_vence_dia;chave_pix;repasse_frequencia;repasse_dia_semana;repasse_dias_mes;repasse_hora;servicos;seg;ter;qua;qui;sex;sab;dom;observacao',
}

export type Planilha = keyof typeof colunas
export const tipos = Object.keys(colunas) as Planilha[]
const dias = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'] as const
const nomesDias = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
type Registro = Record<string, string>
export type Linha = { tipo: Planilha; numero: number; nome: string; erros: string[] }

export const chave = (nome: string) =>
  nome.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ')

function csv(texto: string) {
  const registros: { numero: number; campos: string[]; erros: string[] }[] = []
  let numero = 1
  let inicio = 1
  let campos: string[] = []
  let erros: string[] = []
  let campo = ''
  let estado: 'livre' | 'aspas' | 'fechado' = 'livre'

  function fecharCampo() {
    campos.push(campo.trim())
    campo = ''
    estado = 'livre'
  }

  function fecharLinha() {
    fecharCampo()
    if (campos.length > 1 || campos[0] || erros.length) registros.push({ numero: inicio, campos, erros })
    campos = []
    erros = []
    inicio = numero + 1
  }

  const conteudo = texto.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  for (let i = 0; i < conteudo.length; i += 1) {
    const letra = conteudo[i]
    if (estado === 'aspas') {
      if (letra === '"' && conteudo[i + 1] === '"') {
        campo += '"'
        i += 1
      } else if (letra === '"') estado = 'fechado'
      else campo += letra
    } else if (letra === ';') fecharCampo()
    else if (letra === '\n') fecharLinha()
    else if (letra === '"' && estado === 'livre' && !campo.trim()) {
      estado = 'aspas'
      campo = ''
    } else if (letra === '"' || (estado === 'fechado' && letra.trim())) {
      if (!erros.length) erros.push('Aspas inválidas. Use aspas em torno do campo e dobre as aspas internas.')
    } else if (estado === 'livre') campo += letra
    if (letra === '\n') numero += 1
  }
  if (estado === 'aspas') erros.push('Campo entre aspas sem fechamento.')
  fecharLinha()
  return registros
}

async function ler(tipo: Planilha, arquivo: string) {
  const linhas: Linha[] = []
  let registros: ReturnType<typeof csv>
  try {
    const texto = new TextDecoder('utf-8', { fatal: true }).decode(await readFile(arquivo))
    if (/\0/.test(texto)) throw new Error('Arquivo contém NUL')
    registros = csv(texto)
  } catch {
    return { linhas: [{ tipo, numero: 1, nome: '', erros: ['Não foi possível ler o arquivo em UTF-8.'] }], dados: [] }
  }
  const cabecalho = registros.shift()
  const esperado = colunas[tipo].split(';')
  const campos = cabecalho?.campos ?? []
  if (cabecalho?.erros.length || campos.length !== esperado.length ||
    new Set(campos).size !== esperado.length || esperado.some(coluna => !campos.includes(coluna))) {
    return { linhas: [{ tipo, numero: cabecalho?.numero ?? 1, nome: '', erros: ['Cabeçalho diferente do modelo. Confira as colunas e o separador ponto e vírgula.'] }], dados: [] }
  }
  const dados: { linha: Linha; valores: Registro }[] = []
  for (const registro of registros) {
    const linha = { tipo, numero: registro.numero, nome: registro.campos[campos.indexOf('nome')] ?? '', erros: registro.erros }
    linhas.push(linha)
    if (registro.campos.length !== campos.length) linha.erros.push('Quantidade de colunas diferente do cabeçalho.')
    if (!linha.erros.length) dados.push({
      linha,
      valores: Object.fromEntries(campos.map((coluna, i) => [coluna, registro.campos[i]])),
    })
  }
  return { linhas, dados }
}

function conferir<T>(linha: Linha, validar: () => T): T | undefined {
  try {
    return validar()
  } catch (erro) {
    if (!(erro instanceof ValidationError)) throw erro
    linha.erros.push(erro.message)
  }
}

function centesimos(texto: string, campo: string, maximo = 2_147_483_647) {
  const partes = /^(\d+)(?:[,.](\d{1,2}))?$/.exec(texto)
  if (!partes) throw new ValidationError(`${campo} deve ser um número com até duas casas decimais.`)
  const valor = Number(partes[1]) * 100 + Number((partes[2] ?? '').padEnd(2, '0'))
  if (valor > maximo) throw new ValidationError(`${campo} fora do limite permitido.`)
  return valor
}

function duracao(texto: string) {
  const minutos = /^(\d+)\s*(?:min)?$/i.exec(texto)
  if (minutos) return Number(minutos[1])
  const horas = /^(\d+)\s*h\s*([0-5]?\d)?$/i.exec(texto)
  if (!horas) throw new ValidationError('Duração inválida. Use, por exemplo, 45 min ou 1h30.')
  return Number(horas[1]) * 60 + Number(horas[2] ?? 0)
}

function lista(texto: string) {
  return texto ? [...new Set(texto.split('|').map(chave).filter(Boolean))] : []
}

function simNao(texto: string, campo: string, padrao: boolean) {
  switch (chave(texto)) {
    case 'sim': return true
    case 'nao': return false
    case '': return padrao
    default: throw new ValidationError(`${campo} deve ser sim ou não.`)
  }
}

function regua(v: Registro) {
  const a = centesimos(v.salao_pct, 'Percentual do salão', 10000)
  const b = centesimos(v.produto_pct, 'Percentual do produto', 10000)
  const c = centesimos(v.execucao_pct, 'Percentual da execução', 10000)
  if (a + b + c !== 10000) throw new ValidationError('Os percentuais da régua devem somar 100%.')
  // Os repositórios recebem reais/pontos percentuais. O cliente Prisma os converte na gravação.
  return { nome: v.nome, percentualA: a / 100, percentualB: b / 100, percentualC: c / 100 }
}

function servico(v: Registro) {
  if (v.nome.length > 80 || v.categoria.length > 40) {
    throw new ValidationError('Use até 80 caracteres no serviço e 40 na categoria.')
  }
  const dados = {
    nome: v.nome,
    categoria: v.categoria || null,
    descricaoVitrine: v.descricao_vitrine || null,
    precoBase: centesimos(v.preco, 'Preço') / 100,
    duracaoMinutos: duracao(v.duracao),
    ativo: simNao(v.ativo, 'Ativo', true),
  }
  validateCatalogCommand('servicos', 'create', dados)
  return prepareServiceWrite(dados)
}

function profissional(v: Registro) {
  const dados = {
    nome: v.nome,
    apelido: chave(v.apelido_link) || null,
    whatsapp: v.whatsapp || null,
    especialidade: v.especialidade || null,
    tipoVinculo: chave(v.vinculo),
    aluguelMensal: v.aluguel_mensal ? centesimos(v.aluguel_mensal, 'Aluguel mensal') / 100 : 0,
    aluguelVencimentoDia: v.aluguel_vence_dia ? Number(v.aluguel_vence_dia) : 5,
    chavePix: v.chave_pix || null,
  }
  validateCatalogCommand('profissionais', 'create', dados)
  if (v.aluguel_vence_dia && !/^\d{1,2}$/.test(v.aluguel_vence_dia)) throw new ValidationError('Dia de vencimento inválido.')
  return prepareProfessionalWrite(dados)
}

function repasse(v: Registro) {
  const frequencia = chave(v.repasse_frequencia)
  const dia = chave(v.repasse_dia_semana)
  if (!frequencia && !dia && !v.repasse_dias_mes && !v.repasse_hora) return null
  if ((dia && frequencia !== 'semanal') || (v.repasse_dias_mes && !['mensal', 'quinzenal'].includes(frequencia))) {
    throw new ValidationError('Dias do repasse incompatíveis com a frequência.')
  }
  return validarRegraRepasse({
    frequencia,
    ...(dia ? { diaSemana: dias.findIndex((d, i) => d === dia || chave(nomesDias[i]) === dia) } : {}),
    ...(v.repasse_dias_mes ? { diasMes: v.repasse_dias_mes.split(/[|,]/).map(d => /^\s*\d{1,2}\s*$/.test(d) ? Number(d) : NaN) } : {}),
    ...(v.repasse_hora ? { hora: v.repasse_hora } : {}),
  })
}

type Salao = Parameters<typeof validarEscalaNoSalao>[2]
type Horarios = Parameters<typeof validarEscalaNoSalao>[1]

function escala(v: Registro, linha: Linha, horarios: Horarios, salao: Salao): Horarios {
  return dias.flatMap((dia, diaSemana) => {
    const diaValidado = conferir(linha, () => {
      const texto = chave(v[dia])
      if (!texto) throw new ValidationError(`${nomesDias[diaSemana]}: informe o horário ou folga.`)
      if (texto === 'folga') return { diaSemana, abreMin: null, fechaMin: null }
      const horas = /^(\d{1,2}):([0-5]\d)\s*[-–]\s*(\d{1,2}):([0-5]\d)$/.exec(texto)
      if (!horas || Number(horas[1]) > 23 || Number(horas[3]) > 24 ||
        (horas[3] === '24' && horas[4] !== '00')) {
        throw new ValidationError(`${nomesDias[diaSemana]}: use HH:MM-HH:MM ou folga.`)
      }
      const dado = {
        diaSemana,
        abreMin: Number(horas[1]) * 60 + Number(horas[2]),
        fechaMin: Number(horas[3]) * 60 + Number(horas[4]),
      }
      try {
        validarEscala({ dias: [dado] })
        validarEscalaNoSalao([dado], horarios, salao)
      } catch (erro) {
        if (!(erro instanceof ValidationError)) throw erro
        throw new ValidationError(`${nomesDias[diaSemana]}: ${erro.message.toLowerCase()}.`)
      }
      return dado
    })
    return diaValidado ? [diaValidado] : []
  })
}

export async function lerPlanilhas(arquivos: Record<Planilha, string>) {
  const [reguas, servicos, profissionais] = await Promise.all([
    ler('reguas', arquivos.reguas), ler('servicos', arquivos.servicos), ler('profissionais', arquivos.profissionais),
  ])
  return { reguas, servicos, profissionais }
}

export function interpretar(planilhas: Awaited<ReturnType<typeof lerPlanilhas>>, horarios: Horarios, salao: Salao) {
  const linhas = tipos.flatMap(tipo => planilhas[tipo].linhas)
  for (const linha of linhas) {
    if (!chave(linha.nome) && !linha.erros.length) linha.erros.push('Informe o nome.')
  }
  return {
    linhas,
    reguas: planilhas.reguas.dados.map(({ linha, valores }) => ({
      linha, dados: conferir(linha, () => regua(valores)),
    })),
    servicos: planilhas.servicos.dados.map(({ linha, valores }) => ({
      linha,
      dados: conferir(linha, () => servico(valores)),
      regua: chave(valores.regua),
      profissionais: lista(valores.profissionais),
      adicionais: lista(valores.adicionais),
      fotos: valores.fotos.split('|').map(nome => basename(nome.trim().replace(/\\/g, '/'))).filter(Boolean),
      autorizacaoFotos: conferir(linha, () => simNao(valores.autorizacao_fotos, 'Autorização de fotos', false)),
    })),
    profissionais: planilhas.profissionais.dados.map(({ linha, valores }) => ({
      linha,
      dados: conferir(linha, () => profissional(valores)),
      apelido: chave(valores.apelido_link),
      servicos: lista(valores.servicos),
      escala: escala(valores, linha, horarios, salao),
      repasse: conferir(linha, () => repasse(valores)),
    })),
  }
}
