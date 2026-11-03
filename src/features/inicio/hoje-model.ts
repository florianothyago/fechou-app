import { instantToCivilDateTime, toInstant, toIanaTimeZone } from '@/shared/civil-time'

import type { Hoje, HojeProxima } from './hoje-contract'

/**
 * Funções puras de apoio do Início (computador e celular). Nada aqui calcula dinheiro e nada decide dia
 * pelo relógio do navegador: o "agora" é o `agora` do servidor visto no fuso do salão (cartão date-fns-tz).
 */

const DOIS = (n: number) => String(n).padStart(2, '0')

/** `2026-10-28T10:30` → `10:30`. Datas civis já vêm no fuso do salão e não são reconvertidas. */
export function horaDe(civil: string): string {
  return civil.slice(11, 16)
}

export function minutosDoDia(civil: string): number {
  return Number(civil.slice(11, 13)) * 60 + Number(civil.slice(14, 16))
}

/** Soma minutos a uma data/hora civil, só com aritmética de calendário (sem fuso, sem `Date` local). */
export function somarMinutos(civil: string, minutos: number): string {
  const [ano, mes, dia] = civil.slice(0, 10).split('-').map(Number)
  const total = Date.UTC(ano, mes - 1, dia, Number(civil.slice(11, 13)), Number(civil.slice(14, 16))) + minutos * 60_000
  const d = new Date(total)
  return `${d.getUTCFullYear()}-${DOIS(d.getUTCMonth() + 1)}-${DOIS(d.getUTCDate())}T${DOIS(d.getUTCHours())}:${DOIS(d.getUTCMinutes())}`
}

export function somarDias(data: string, dias: number): string {
  return somarMinutos(`${data}T00:00`, dias * 1440).slice(0, 10)
}

/** `15h30`, `2h`, `45 min`. */
export function duracaoTexto(minutos: number): string {
  if (minutos < 60) return `${minutos} min`
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  return m ? `${h}h${DOIS(m)}` : `${h}h`
}

export function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? nome
}

export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return '?'
  const primeira = partes[0][0]
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : ''
  return (primeira + ultima).toUpperCase()
}

export function plural(n: number, singular: string, pluralTexto: string): string {
  return n === 1 ? singular : pluralTexto
}

/** "agora" em data/hora civil do salão. Salão sem fuso segue a convenção legada do servidor (relógio em UTC). */
export function agoraCivil(hoje: Pick<Hoje, 'agora' | 'timeZone'>): string {
  return instantToCivilDateTime(toInstant(new Date(hoje.agora)), toIanaTimeZone(hoje.timeZone ?? 'UTC'))
}

/** Hora `HH:mm` de um instante ISO no fuso do salão (`null` = convenção legada, UTC). */
export function horaDoInstante(iso: string, timeZone: string | null): string {
  return horaDe(instantToCivilDateTime(toInstant(new Date(iso)), toIanaTimeZone(timeZone ?? 'UTC')))
}

export function minutosAgora(hoje: Pick<Hoje, 'agora' | 'timeZone'>): number {
  return minutosDoDia(agoraCivil(hoje))
}

export function saudacao(hoje: Pick<Hoje, 'agora' | 'timeZone'>): string {
  const hora = Math.floor(minutosAgora(hoje) / 60)
  if (hora < 12) return 'Bom dia'
  if (hora < 18) return 'Boa tarde'
  return 'Boa noite'
}

function dataUtc(data: string): Date {
  const [ano, mes, dia] = data.split('-').map(Number)
  return new Date(Date.UTC(ano, mes - 1, dia, 12))
}

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

/** `Quarta, 28 de outubro`. */
export function dataExtensa(data: string): string {
  const partes = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(dataUtc(data))
  // "quarta-feira, 28 de outubro" → "Quarta, 28 de outubro" (texto do lab).
  return capitalizar(partes.replace('-feira', ''))
}

/** `Qua, 28 out`. */
export function dataCurta(data: string): string {
  const texto = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(dataUtc(data))
  return capitalizar(texto.replace(/\./g, '').replace(' de ', ' '))
}

/** `quinta, 29`. */
export function diaDaSemanaENumero(data: string): string {
  const semana = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' }).format(dataUtc(data)).replace('-feira', '')
  return `${semana}, ${Number(data.slice(8, 10))}`
}

/** `Seg`, `Ter`, … (rótulo curto do dia da semana). */
export function semanaCurta(data: string): string {
  return capitalizar(new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' }).format(dataUtc(data)).replace('.', ''))
}

/** Segunda a domingo da semana que contém `data`. */
export function diasDaSemana(data: string): string[] {
  const dow = dataUtc(data).getUTCDay() // 0 = domingo
  const desdeSegunda = (dow + 6) % 7
  const segunda = somarDias(data, -desdeSegunda)
  return Array.from({ length: 7 }, (_, i) => somarDias(segunda, i))
}

export function esperaTexto(minutos: number): string {
  return minutos < 1 ? 'chegou agora' : `chegou há ${minutos} min`
}

// ---------------------------------------------------------------------------------------------
// Rotina do dia (abrir, durante, fechar) — só com o que o contrato entrega
// ---------------------------------------------------------------------------------------------

export type SecaoRotinaId = 'abrir' | 'durante' | 'fechar'
export type EstadoItem = 'feito' | 'aberto' | 'info'
export type IconeRotina = 'users' | 'alert' | 'clock' | 'scissors' | 'userx' | 'spark' | 'check' | 'cal' | 'wa'

export type AcaoRotina =
  | { tipo: 'abrir'; agendamentoId: string; rotulo: string }
  | { tipo: 'agenda'; rotulo: string }
  /** WhatsApp de 1 clique pedindo a confirmação (sem telefone, só o botão "Confirmou") e o registro "Confirmou". */
  | { tipo: 'confirmar'; agendamentoId: string; clienteNome: string; whatsapp: string | null }

export interface ItemRotina {
  id: string
  icone: IconeRotina
  titulo: string
  sub?: string
  estado: EstadoItem
  acao?: AcaoRotina
}

export interface SecaoRotina {
  id: SecaoRotinaId
  titulo: string
  quando: string
  atual: boolean
  itens: ItemRotina[]
  /** Itens com conferência (feito ou aberto); `info` não entra na conta "2 de 3". */
  feitos: number
  total: number
}

export interface Rotina {
  secoes: SecaoRotina[]
  /** Quantas coisas esperam a gestora/recepção agora (alimenta "N coisas precisam de você"). */
  abertas: number
}

function lista(textos: string[], limite = 3): string {
  const mostra = textos.slice(0, limite)
  const resto = textos.length - mostra.length
  return resto > 0 ? `${mostra.join(' · ')} · +${resto}` : mostra.join(' · ')
}

export function proximasComFalta(hoje: Hoje): HojeProxima[] {
  return hoje.proximas.filter((p) => p.cliente.faltasRecentes > 0)
}

/** Clientes que ainda passam pelo balcão hoje (espera, atendimento e próximas), sem repetir o mesmo atendimento. */
function clientesDoDia(hoje: Hoje): Array<{ agendamentoId: string; cliente: HojeProxima['cliente'] }> {
  const vistos = new Map<string, HojeProxima['cliente']>()
  for (const item of [...hoje.naEspera, ...hoje.emAtendimento, ...hoje.proximas]) {
    if (!vistos.has(item.agendamentoId)) vistos.set(item.agendamentoId, item.cliente)
  }
  return [...vistos].map(([agendamentoId, cliente]) => ({ agendamentoId, cliente }))
}

function minusculaInicial(texto: string): string {
  return texto.charAt(0).toLowerCase() + texto.slice(1)
}

/**
 * `2 primeira visita (Íris, Lia) · 1 com cuidado (Carla: couro cabeludo sensível)` (lab `desk-01`); `null` quando não há
 * nenhum dos dois. As contagens são do dia inteiro (`resumoHoje`); os nomes de primeira visita saem de quem ainda passa
 * pelo balcão. Sem `comCuidado` (profissional), o cuidado aparece só pelo indicador, sem o texto.
 */
export function quemVemDetalhe(hoje: Hoje): string | null {
  const clientes = clientesDoDia(hoje)
  const primeira = clientes.filter((c) => c.cliente.primeiraVisita).map((c) => primeiroNome(c.cliente.nome))
  const totalPrimeira = Math.max(hoje.resumoHoje.primeiraVisita, primeira.length)
  const cuidados = hoje.resumoHoje.comCuidado
    ? hoje.resumoHoje.comCuidado.map((c) => `${primeiroNome(c.clienteNome)}: ${minusculaInicial(c.texto)}`)
    : clientes.filter((c) => c.cliente.temCuidado).map((c) => primeiroNome(c.cliente.nome))
  const partes = [
    totalPrimeira ? `${totalPrimeira} primeira visita${primeira.length ? ` (${primeira.join(', ')})` : ''}` : null,
    cuidados.length ? `${cuidados.length} com cuidado (${cuidados.join('; ')})` : null,
  ].filter(Boolean)
  return partes.length ? partes.join(' · ') : null
}

/** Link `wa.me` com o texto já escrito; `null` sem telefone válido (10 a 13 dígitos; sem DDI vira +55). */
export function linkWhatsApp(telefone: string | null | undefined, texto: string): string | null {
  const digitos = (telefone ?? '').replace(/\D/g, '')
  if (digitos.length < 10 || digitos.length > 13) return null
  const numero = digitos.length <= 11 ? `55${digitos}` : digitos
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`
}

/** Próximas chegadas que ainda não confirmaram, na ordem do horário. */
export function semConfirmarHoje(hoje: Hoje): HojeProxima[] {
  const chegaram = new Set(hoje.naEspera.map((e) => e.agendamentoId))
  return hoje.proximas
    .filter((p) => p.confirmacao === 'pendente' && !chegaram.has(p.agendamentoId))
    .sort((a, b) => a.horario.localeCompare(b.horario))
}

function itemSemConfirmar(hoje: Hoje): ItemRotina {
  const pendentes = semConfirmarHoje(hoje)
  const total = Math.max(hoje.resumoHoje.semConfirmar, pendentes.length)
  if (total === 0 || pendentes.length === 0) {
    return { id: 'sem-confirmar', icone: 'wa', titulo: 'Todas as clientes de hoje confirmaram', estado: 'feito' }
  }
  const primeira = pendentes[0]
  return {
    id: 'sem-confirmar',
    icone: 'wa',
    titulo: `${total} ${plural(total, 'cliente de hoje sem confirmar', 'clientes de hoje sem confirmar')}`,
    sub: lista(pendentes.map((p) => `${primeiroNome(p.cliente.nome)} ${horaDe(p.horario)}`)),
    estado: 'aberto',
    acao: {
      tipo: 'confirmar',
      agendamentoId: primeira.agendamentoId,
      clienteNome: primeira.cliente.nome,
      whatsapp: linkWhatsApp(
        primeira.cliente.telefone,
        `Oi, ${primeiroNome(primeira.cliente.nome)}! Confirmando seu horário hoje às ${horaDe(primeira.horario)} com ${primeiroNome(primeira.profissional.nome)}. Podemos contar com você?`,
      ),
    },
  }
}

export function montarRotina(hoje: Hoje): Rotina {
  const { resumo, naEspera, emAtendimento, proximas, lacunas, amanha } = hoje
  const agora = minutosAgora(hoje)
  const atual: SecaoRotinaId = agora < 9 * 60 ? 'abrir' : agora < 18 * 60 ? 'durante' : 'fechar'

  const restantes = naEspera.length + emAtendimento.length + proximas.length
  const comFalta = proximasComFalta(hoje)

  const abrir: ItemRotina[] = [
    {
      id: 'quem-vem',
      icone: 'users',
      titulo: `Quem vem hoje: ${resumo.total} ${plural(resumo.total, 'atendimento', 'atendimentos')}`,
      sub: quemVemDetalhe(hoje) ?? `${restantes} ainda por vir · ${resumo.concluidos} ${plural(resumo.concluidos, 'concluído', 'concluídos')}`,
      estado: 'feito',
    },
    itemSemConfirmar(hoje),
    comFalta.length
      ? {
          id: 'faltas',
          icone: 'alert',
          titulo: `${comFalta.length} ${plural(comFalta.length, 'cliente com faltas recentes', 'clientes com faltas recentes')}`,
          sub: lista(comFalta.map((p) => `${primeiroNome(p.cliente.nome)} ${horaDe(p.horario)}`)),
          estado: 'aberto',
          acao: { tipo: 'abrir', agendamentoId: comFalta[0].agendamentoId, rotulo: 'Ver' },
        }
      : null,
  ].filter((item): item is ItemRotina => item !== null)

  const durante: ItemRotina[] = [
    naEspera.length
      ? {
          id: 'na-espera',
          icone: 'clock',
          titulo: `${naEspera.length} ${plural(naEspera.length, 'cliente na espera', 'clientes na espera')}`,
          sub: lista(naEspera.map((e) => `${primeiroNome(e.cliente.nome)} · ${e.esperaMin} min · com ${primeiroNome(e.profissional.nome)}`)),
          estado: 'aberto',
          acao: { tipo: 'abrir', agendamentoId: naEspera[0].agendamentoId, rotulo: 'Ver' },
        }
      : { id: 'na-espera', icone: 'clock', titulo: 'Ninguém esperando', estado: 'feito' },
    {
      id: 'em-atendimento',
      icone: 'scissors',
      titulo: emAtendimento.length
        ? `${emAtendimento.length} em atendimento`
        : 'Nenhum atendimento em andamento',
      sub: emAtendimento.length
        ? lista(emAtendimento.map((a) => `${primeiroNome(a.profissional.nome)} até ${horaDe(a.previstoFim)}`))
        : undefined,
      estado: 'info',
      ...(emAtendimento.length
        ? { acao: { tipo: 'abrir' as const, agendamentoId: emAtendimento[0].agendamentoId, rotulo: emAtendimento.length === 1 ? `Fechar ${primeiroNome(emAtendimento[0].cliente.nome)}` : 'Fechar comanda' } }
        : {}),
    },
    ...(resumo.naoCompareceu > 0
      ? [
          {
            id: 'nao-veio',
            icone: 'userx' as const,
            titulo: `${resumo.naoCompareceu} ${plural(resumo.naoCompareceu, 'cliente não veio', 'clientes não vieram')} hoje`,
            sub: 'confira na agenda',
            estado: 'info' as const,
            acao: { tipo: 'agenda' as const, rotulo: 'Ver agenda' },
          },
        ]
      : []),
    lacunas.length
      ? {
          id: 'livres',
          icone: 'spark',
          titulo: `${lacunas.length} ${plural(lacunas.length, 'horário livre', 'horários livres')} hoje`,
          sub: lista(lacunas.map((l) => `${primeiroNome(l.profissional.nome)} ${horaDe(l.inicio)}–${horaDe(l.fim)}`)),
          estado: 'aberto',
          acao: { tipo: 'agenda', rotulo: 'Encaixar' },
        }
      : { id: 'livres', icone: 'spark', titulo: 'Agenda cheia daqui pra frente', estado: 'feito' },
  ]

  const emAberto = restantes
  const fechar: ItemRotina[] = [
    {
      id: 'dia',
      icone: 'check',
      titulo: `${resumo.concluidos} de ${resumo.total} ${plural(resumo.total, 'atendimento concluído', 'atendimentos concluídos')}`,
      sub: emAberto ? `${emAberto} ainda ${plural(emAberto, 'aberto', 'abertos')}` : 'todos resolvidos',
      estado: emAberto === 0 ? 'feito' : 'aberto',
    },
    {
      id: 'amanha',
      icone: 'cal',
      titulo: `Amanhã: ${amanha.total} ${plural(amanha.total, 'atendimento', 'atendimentos')} · ${amanha.ocupacaoPct}% ocupado`,
      sub: amanha.total ? amanhaDetalhe(amanha) : 'nada marcado ainda',
      estado: 'info',
      acao: { tipo: 'agenda', rotulo: 'Ver agenda' },
    },
  ]

  const secao = (id: SecaoRotinaId, titulo: string, quando: string, itens: ItemRotina[]): SecaoRotina => {
    const contaveis = itens.filter((i) => i.estado !== 'info')
    return { id, titulo, quando, atual: atual === id, itens, feitos: contaveis.filter((i) => i.estado === 'feito').length, total: contaveis.length }
  }

  const secoes = [
    secao('abrir', 'Abrir o dia', 'até 9h', abrir),
    secao('durante', 'Durante o dia', atual === 'durante' ? 'agora' : 'das 9h às 18h', durante),
    secao('fechar', 'Fechar o dia', 'a partir das 18h', fechar),
  ]

  // O fim do dia só pesa na conta quando o dia chegou lá (de manhã tudo estaria "aberto").
  const abertas = secoes
    .filter((s) => s.id !== 'fechar' || s.atual)
    .flatMap((s) => s.itens)
    .filter((i) => i.estado === 'aberto').length

  return { secoes, abertas }
}

/** `6 clientes ainda sem confirmar · 2 primeira visita` (lab `desk-01`, prévia de amanhã). */
export function amanhaDetalhe(amanha: Hoje['amanha']): string {
  const partes = [
    amanha.semConfirmar
      ? `${amanha.semConfirmar} ${plural(amanha.semConfirmar, 'cliente ainda sem confirmar', 'clientes ainda sem confirmar')}`
      : 'todas confirmaram',
    amanha.primeiraVisita ? `${amanha.primeiraVisita} primeira visita` : null,
  ]
  return partes.filter(Boolean).join(' · ')
}

export function livresTotalMin(hoje: Hoje): number {
  return hoje.lacunas.reduce((soma, l) => soma + l.minutos, 0)
}

/** Quantas clientes já passaram pelo balcão hoje (chegaram, estão em atendimento ou concluíram) e quantas eram esperadas. */
export function chegadas(hoje: Hoje): { chegaram: number; esperadas: number } {
  const { resumo } = hoje
  const esperadas = Math.max(0, resumo.total - resumo.cancelados - resumo.naoCompareceu)
  const chegaram = Math.min(esperadas, hoje.naEspera.length + hoje.emAtendimento.length + resumo.concluidos)
  return { chegaram, esperadas }
}

// ---------------------------------------------------------------------------------------------
// Equipe (lista do servidor: todas as profissionais ativas, inclusive de folga)
// ---------------------------------------------------------------------------------------------

export interface MembroEquipe {
  id: string
  nome: string
  estado: 'atendendo' | 'livre' | 'folga'
  texto: string
  /** Fim previsto do atendimento em curso, `HH:mm`. */
  ate?: string
}

export function equipeDoDia(hoje: Hoje): MembroEquipe[] {
  return hoje.equipe
    .map(({ profissional, status, proximoHorario }): MembroEquipe => {
      const base = { id: profissional.id, nome: profissional.nome }
      if (status === 'folga') return { ...base, estado: 'folga', texto: 'Folga hoje' }
      if (status === 'atendendo') {
        const atendimento = hoje.emAtendimento.find((a) => a.profissional.id === profissional.id)
        return atendimento
          ? { ...base, estado: 'atendendo', texto: `Atendendo ${primeiroNome(atendimento.cliente.nome)} · até ${horaDe(atendimento.previstoFim)}`, ate: horaDe(atendimento.previstoFim) }
          : { ...base, estado: 'atendendo', texto: 'Atendendo agora' }
      }
      if (!proximoHorario) return { ...base, estado: 'livre', texto: 'Livre pelo resto do dia' }
      const proxima = [...hoje.naEspera, ...hoje.proximas].find((p) => p.profissional.id === profissional.id && p.horario === proximoHorario)
      return {
        ...base,
        estado: 'livre',
        texto: proxima ? `Livre · ${primeiroNome(proxima.cliente.nome)} às ${horaDe(proximoHorario)}` : `Livre · próxima às ${horaDe(proximoHorario)}`,
      }
    })
    .sort((a, b) => Number(a.estado === 'folga') - Number(b.estado === 'folga') || a.nome.localeCompare(b.nome, 'pt-BR'))
}

/** A profissional está atendendo agora? (lista do servidor; quem não aparece conta como ocupada por segurança). */
export function profissionalLivre(hoje: Hoje, profissionalId: string): boolean {
  return hoje.equipe.find((m) => m.profissional.id === profissionalId)?.status === 'livre'
}
