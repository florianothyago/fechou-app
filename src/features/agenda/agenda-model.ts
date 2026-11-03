import type { GradeAgendamento, GradeProfissional } from '@/features/gestora-mobile/grade-contract'
import type { BalcaoLacuna } from './agenda-contract'

/**
 * Funções puras da Agenda do balcão: horas, blocos, lacunas e a conta do "soltar". Nada aqui grava nem decide
 * disponibilidade: quem decide se um horário vale é o servidor (reagendar devolve 409 em conflito).
 */

/** Passo da grade: 15 minutos. */
export const PASSO_MIN = 15
/** Altura de uma hora na grade (lab `PX = 64`). */
export const PX_POR_HORA = 64
export const PX_POR_PASSO = (PX_POR_HORA / 60) * PASSO_MIN
/** Menor lacuna que vira "livre · encaixar" (lab: 30 min no computador). */
export const LACUNA_MIN = 30
/** Largura de coluna usada só quando o navegador ainda não mediu (e nos testes, sem layout). */
export const LARGURA_COLUNA_PADRAO = 240

const DOIS = (n: number) => String(n).padStart(2, '0')

export const hm = (min: number) => `${DOIS(Math.floor(min / 60))}:${DOIS(min % 60)}`
export const paraMinutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5))
export const dataHoraCivil = (data: string, min: number) => `${data}T${hm(min)}`

export const arredondarParaCima = (min: number, passo = PASSO_MIN) => Math.ceil(min / passo) * passo
export const arredondar = (min: number, passo = PASSO_MIN) => Math.round(min / passo) * passo

export type SituacaoDoBloco = 'agendado' | 'em_atendimento' | 'finalizado' | 'cancelado' | 'nao_compareceu' | 'bloqueado' | 'outro'

export function situacaoDe(status: string): SituacaoDoBloco {
  switch (status) {
    case 'agendado':
    case 'confirmado':
      return 'agendado'
    case 'em_atendimento':
    case 'em_andamento':
      return 'em_atendimento'
    case 'finalizado':
      return 'finalizado'
    case 'cancelado':
      return 'cancelado'
    case 'nao_compareceu':
    case 'no_show':
    case 'nao-compareceu':
      return 'nao_compareceu'
    case 'bloqueado':
    case 'bloqueio':
      return 'bloqueado'
    default:
      return 'outro'
  }
}

/** Ocupa a agenda da profissional (cancelado e não veio liberam o horário). */
export const ocupaHorario = (status: string) => {
  const s = situacaoDe(status)
  return s !== 'cancelado' && s !== 'nao_compareceu'
}

/** Só quem ainda não começou pode ser remarcado (o servidor também recusa os demais). */
export const podeRemarcar = (status: string) => situacaoDe(status) === 'agendado'

export interface BlocoDoDia {
  id: string
  profissionalId: string
  inicio: number
  fim: number
  cliente: string
  /** Só para gestora e recepção (a grade não manda para a profissional). */
  clienteId?: string
  servico: string
  adicionais: string[]
  status: string
  situacao: SituacaoDoBloco
  observacoes: string | null
  hora: string
}

export function blocosDa(prof: GradeProfissional): BlocoDoDia[] {
  return prof.agendamentos.map((a: GradeAgendamento) => ({
    id: a.id,
    profissionalId: prof.profissionalId,
    inicio: a.slotInicio,
    fim: a.slotFim,
    cliente: a.cliente,
    clienteId: a.clienteId,
    servico: a.servico,
    adicionais: a.adicionais,
    status: a.status,
    situacao: situacaoDe(a.status),
    observacoes: a.observacoes ?? null,
    hora: a.hora,
  }))
}

export interface FaixaLivre {
  profissionalId: string
  inicio: number
  fim: number
}

/**
 * Faixas livres de uma profissional vindas do servidor (`lacunas` do balcão). O servidor já descontou o passado e o
 * expediente; aqui só alinhamos o começo à grade de 15 min e descartamos o que ficou menor que 30 min.
 */
export function faixasLivresDe(lacunas: readonly BalcaoLacuna[], profissionalId: string, data: string): FaixaLivre[] {
  const faixas: FaixaLivre[] = []
  for (const l of lacunas) {
    if (l.profissional.id !== profissionalId) continue
    if (l.inicio.slice(0, 10) !== data) continue
    const inicio = arredondarParaCima(paraMinutos(l.inicio.slice(11, 16)))
    const fim = paraMinutos(l.fim.slice(11, 16))
    if (fim - inicio >= LACUNA_MIN) faixas.push({ profissionalId, inicio, fim })
  }
  return faixas
}

/** Conflito só para aviso visual; a palavra final é do servidor. */
export function conflitoCom(blocos: readonly BlocoDoDia[], profissionalId: string, inicio: number, fim: number, ignorarId?: string): BlocoDoDia | null {
  return (
    blocos.find((b) => b.id !== ignorarId && b.profissionalId === profissionalId && ocupaHorario(b.status) && b.inicio < fim && b.fim > inicio) ?? null
  )
}

export interface OrigemDoArraste {
  colunaIdx: number
  inicio: number
  duracao: number
}

export interface DestinoDoArraste {
  colunaIdx: number
  inicio: number
}

/**
 * Converte o deslocamento do arraste (pixels, vindo do mouse ou do teclado) no novo horário e na nova coluna.
 * Arredonda para 15 min e prende dentro do expediente da grade (cartão dnd-kit, regra 5: sem `@dnd-kit/modifiers`).
 */
export function calcularDestino(args: {
  origem: OrigemDoArraste
  deltaX: number
  deltaY: number
  larguraColuna: number
  totalColunas: number
  abertura: number
  fechamento: number
}): DestinoDoArraste {
  const { origem, deltaX, deltaY, larguraColuna, totalColunas, abertura, fechamento } = args
  const largura = larguraColuna > 0 ? larguraColuna : LARGURA_COLUNA_PADRAO
  const colunaIdx = Math.max(0, Math.min(totalColunas - 1, origem.colunaIdx + Math.round(deltaX / largura)))
  const bruto = arredondar(origem.inicio + (deltaY / PX_POR_PASSO) * PASSO_MIN)
  const maximo = Math.max(abertura, fechamento - origem.duracao)
  return { colunaIdx, inicio: Math.max(abertura, Math.min(maximo, bruto)) }
}

/** Rótulo "14:00–14:45" de um bloco. */
export const faixaTexto = (inicio: number, fim: number) => `${hm(inicio)}–${hm(fim)}`

/** Cabeçalho do dia na Agenda: "Hoje, 28 out" ou "Qui, 29 out". */
export function tituloDoDia(data: string, hoje: string | null, curta: (d: string) => string): string {
  return data === hoje ? `Hoje, ${curta(data).split(', ').pop() ?? curta(data)}` : curta(data)
}

/**
 * Faixas livres calculadas aqui, só quando o balcão do dia não chegou (erro ou ainda carregando). Mesma régua do
 * servidor: 30 min no mínimo, começo na grade de 15 min, nada antes de `apartirDe`.
 */
export function faixasLivresLocais(blocos: readonly BlocoDoDia[], profissionalId: string, abertura: number, fechamento: number, apartirDe: number): FaixaLivre[] {
  const ocupados = blocos.filter((b) => b.profissionalId === profissionalId && ocupaHorario(b.status)).sort((a, b) => a.inicio - b.inicio)
  const faixas: FaixaLivre[] = []
  let cur = Math.max(abertura, arredondarParaCima(apartirDe))
  for (const b of ocupados) {
    if (b.inicio - cur >= LACUNA_MIN) faixas.push({ profissionalId, inicio: cur, fim: b.inicio })
    cur = Math.max(cur, arredondarParaCima(b.fim))
  }
  if (fechamento - cur >= LACUNA_MIN) faixas.push({ profissionalId, inicio: cur, fim: fechamento })
  return faixas
}

/** "45 min", "3h", "1h15": duração de uma faixa. */
export function duracaoCurta(min: number): string {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`
}
