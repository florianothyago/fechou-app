import type { Profissional, RegraRepasse, Regua, Servico } from './clients/cadastros-client'

export { duracaoCurta, lerPreco, soDigitos, telefoneEmTexto, whatsappValido } from '@/features/onboarding/model'

export const SEM_CATEGORIA = 'Sem categoria'

/** `1h30`, `1h`, `45 min`, `45`, `90 min` → minutos; vazio ou inválido → null. */
export function lerDuracao(texto: string): number | null {
  const t = texto.trim().toLowerCase().replace(/\s+/g, '')
  const hm = /^(\d{1,2})h(\d{1,2})?(min)?$/.exec(t)
  const valor = hm ? Number(hm[1]) * 60 + Number(hm[2] ?? 0) : /^(\d{1,4})(min)?$/.test(t) ? Number(t.replace('min', '')) : NaN
  return Number.isInteger(valor) && valor > 0 && valor <= 1440 ? valor : null
}

/** Serviços agrupados por categoria, na ordem em que a categoria aparece (lab `desk-33`). */
export function agruparPorCategoria(servicos: readonly Servico[]): Array<{ categoria: string; servicos: Servico[] }> {
  const grupos = new Map<string, Servico[]>()
  for (const s of servicos) {
    const c = s.categoria?.trim() || SEM_CATEGORIA
    grupos.set(c, [...(grupos.get(c) ?? []), s])
  }
  return [...grupos].map(([categoria, lista]) => ({ categoria, servicos: lista }))
}

/** Régua aplicada ao serviço: a régua do salão que o lista (a primeira, se houver mais de uma). */
export function reguaDoServico(servico: Servico, reguas: readonly Regua[]): Regua | null {
  return reguas.find((r) => r.servicos.some((s) => s.id === servico.id)) ?? null
}

/**
 * Novos vínculos ao trocar a régua de um serviço: entra na régua escolhida e sai das outras que o listavam.
 * Devolve só as réguas que mudam (cada `PUT` substitui a lista inteira).
 */
export function vinculosAoTrocarRegua(servicoId: string, novaReguaId: string | null, reguas: readonly Regua[]): Array<{ id: string; servicoIds: string[] }> {
  const mudancas: Array<{ id: string; servicoIds: string[] }> = []
  for (const r of reguas) {
    const ids = r.servicos.map((s) => s.id)
    const tem = ids.includes(servicoId)
    if (r.id === novaReguaId && !tem) mudancas.push({ id: r.id, servicoIds: [...ids, servicoId] })
    if (r.id !== novaReguaId && tem) mudancas.push({ id: r.id, servicoIds: ids.filter((id) => id !== servicoId) })
  }
  return mudancas
}

/**
 * Habilitações que mudam ao editar "Quem faz" de um serviço: para cada profissional que entrou ou saiu,
 * a lista completa de serviços dela (o `PUT` substitui tudo).
 */
export function habilitacoesAoEditarServico(
  servicoId: string,
  escolhidas: readonly string[],
  profissionais: readonly Profissional[],
): Array<{ id: string; servicoIds: string[] }> {
  const mudancas: Array<{ id: string; servicoIds: string[] }> = []
  for (const p of profissionais) {
    const tem = p.servicoIds.includes(servicoId)
    const quer = escolhidas.includes(p.id)
    if (quer && !tem) mudancas.push({ id: p.id, servicoIds: [...p.servicoIds, servicoId] })
    if (!quer && tem) mudancas.push({ id: p.id, servicoIds: p.servicoIds.filter((id) => id !== servicoId) })
  }
  return mudancas
}

export const DIAS_SEMANA_LONGOS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'] as const

/** `Diário · 18:00`, `Semanal · sexta`, `Quinzenal · dias 1 e 16`, `Mensal · dia 1`. */
export function regraEmTexto(regra: RegraRepasse | null | undefined): string {
  if (!regra) return 'Sem regra de repasse'
  const hora = regra.hora ?? '18:00'
  switch (regra.frequencia) {
    case 'diaria':
      return `Diário · ${hora}`
    case 'semanal':
      return regra.diaSemana === null ? 'Semanal' : `Semanal · ${DIAS_SEMANA_LONGOS[regra.diaSemana] ?? ''}`
    case 'quinzenal': {
      const dias = regra.diasMes?.length ? regra.diasMes : [1, 16]
      return `Quinzenal · dias ${dias.join(' e ')}`
    }
    case 'mensal':
      return `Mensal · dia ${(regra.diasMes?.length ? regra.diasMes : [1])[0]}`
    default:
      return regra.frequencia
  }
}

export function vinculoEmTexto(tipoVinculo: string): string {
  return tipoVinculo === 'sublocada' ? 'Sublocada' : tipoVinculo === 'comissionada' ? 'Comissionada' : tipoVinculo
}

export function plural(n: number, um: string, varios: string): string {
  return `${n} ${n === 1 ? um : varios}`
}

/** Apelido do link pessoal (`/{slug}/{apelido}`): o servidor aceita 2–30 de a-z, 0-9 e hífen; `agendar`/`reagendar` são reservados. */
const APELIDO = /^[a-z0-9-]{2,30}$/
const APELIDOS_RESERVADOS = ['agendar', 'reagendar']

/** Enquanto digita: minúsculas, sem acento, espaço vira hífen e o resto sai. */
export function normalizarApelido(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 30)
}

/** Vazio é válido (sem apelido, o link usa `?profissional=id`). */
export function apelidoValido(apelido: string): boolean {
  return apelido === '' || (APELIDO.test(apelido) && !APELIDOS_RESERVADOS.includes(apelido))
}
