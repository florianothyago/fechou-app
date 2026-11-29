/**
 * Regras puras do primeiro acesso da gestora (lab `v3-onb.js`, BR-ONB-001): modelos de serviço por área,
 * horário inicial, passo de retomada e conversões de texto. Sem dinheiro calculado: o preço digitado vai
 * como número para o servidor, que é quem valida.
 */

export const PASSOS = ['Salão', 'Horário', 'Serviços', 'Equipe', 'Link pronto'] as const
export type Passo = 0 | 1 | 2 | 3 | 4

export const AREAS = ['Cabelo', 'Unhas', 'Estética', 'Cílios'] as const
export type Area = (typeof AREAS)[number]

export interface ModeloDeServico {
  nome: string
  preco: number
  duracaoMinutos: number
}

/** Listas prontas do lab; a gestora ajusta o preço antes de salvar. */
export const MODELOS: Record<Area, ModeloDeServico[]> = {
  Cabelo: [
    { nome: 'Corte feminino', preco: 80, duracaoMinutos: 45 },
    { nome: 'Escova', preco: 60, duracaoMinutos: 45 },
    { nome: 'Coloração', preco: 170, duracaoMinutos: 90 },
    { nome: 'Hidratação', preco: 60, duracaoMinutos: 40 },
  ],
  Unhas: [
    { nome: 'Manicure', preco: 45, duracaoMinutos: 45 },
    { nome: 'Pé e mão', preco: 70, duracaoMinutos: 60 },
    { nome: 'Esmaltação em gel', preco: 90, duracaoMinutos: 90 },
  ],
  Estética: [
    { nome: 'Design de sobrancelha', preco: 40, duracaoMinutos: 30 },
    { nome: 'Limpeza de pele', preco: 150, duracaoMinutos: 60 },
    { nome: 'Drenagem linfática', preco: 130, duracaoMinutos: 60 },
  ],
  Cílios: [
    { nome: 'Extensão fio a fio', preco: 160, duracaoMinutos: 120 },
    { nome: 'Lash lifting', preco: 120, duracaoMinutos: 60 },
  ],
}

export const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const

export interface DiaDoSalao {
  diaSemana: number
  abreMin: number | null
  fechaMin: number | null
}

/** Horário sugerido do lab: terça a sexta 09–19, sábado 08–15, domingo e segunda fechado. */
export function horarioPadrao(diaSemana: number): { abreMin: number; fechaMin: number } {
  return diaSemana === 6 ? { abreMin: 8 * 60, fechaMin: 15 * 60 } : { abreMin: 9 * 60, fechaMin: 19 * 60 }
}

export function semanaSugerida(): DiaDoSalao[] {
  return DIAS_CURTOS.map((_, diaSemana) =>
    diaSemana <= 1 ? { diaSemana, abreMin: null, fechaMin: null } : { diaSemana, ...horarioPadrao(diaSemana) },
  )
}

/** Junta o que o servidor já tem com a sugestão: dia salvo vence; dia ausente usa a sugestão. */
export function semanaInicial(salvos: readonly DiaDoSalao[]): DiaDoSalao[] {
  if (salvos.length === 0) return semanaSugerida()
  return DIAS_CURTOS.map((_, diaSemana) => {
    const salvo = salvos.find((d) => d.diaSemana === diaSemana)
    return salvo ? { diaSemana, abreMin: salvo.abreMin, fechaMin: salvo.fechaMin } : { diaSemana, abreMin: null, fechaMin: null }
  })
}

export function hhmm(minutos: number): string {
  return `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`
}

/** `45 min`, `1h`, `1h30`, `2h`. */
export function duracaoCurta(minutos: number): string {
  if (minutos < 60) return `${minutos} min`
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`
}

/** `R$ 80,00` → 80; `170,5` → 170.5; vazio ou inválido → null. */
export function lerPreco(texto: string): number | null {
  const limpo = texto.replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')
  if (!limpo) return null
  const valor = Number(limpo)
  return Number.isFinite(valor) && valor > 0 ? Math.round(valor * 100) / 100 : null
}

export function precoEmTexto(valor: number): string {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

/** Só dígitos; aceita 10–13 (regra do servidor para WhatsApp). `null` quando vazio. */
export function soDigitos(texto: string): string {
  return texto.replace(/\D/g, '')
}

export function whatsappValido(texto: string): boolean {
  const d = soDigitos(texto)
  return d.length === 0 || (d.length >= 10 && d.length <= 13)
}

/** `47999998888` → `(47) 99999-8888`; `4733331200` → `(47) 3333-1200`; com DDI 55 também. */
export function telefoneEmTexto(digitos: string | null | undefined): string {
  if (!digitos) return ''
  const d = digitos.length > 11 && digitos.startsWith('55') ? digitos.slice(2) : digitos
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return digitos
}

/** Link `wa.me` com DDI do Brasil quando o número vem sem ele. */
export function linkWhatsApp(digitos: string, texto: string): string {
  const d = soDigitos(digitos)
  const comDdi = d.length <= 11 ? `55${d}` : d
  return `https://wa.me/${comDdi}?text=${encodeURIComponent(texto)}`
}

export function mesmoNome(a: string, b: string): boolean {
  const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase()
  return norm(a) === norm(b)
}

export interface EstadoDoSalao {
  completo?: boolean
  /** Pendências de `/api/onboarding/status` (`TIME_ZONE`, `SCHEDULE`). */
  pendencias: readonly string[]
  /** WhatsApp ou endereço já preenchidos: o passo "Salão" já foi visto. */
  salaoPreenchido: boolean
  servicos: number
  /** Serviços ativos ligados a alguma régua (régua do salão compartilhada ou antiga por serviço). */
  servicosComRegua: number
  profissionais: number
}

/** Progresso de cada passo conforme as informações carregadas do servidor. */
export function progressoDoOnboarding(e: EstadoDoSalao) {
  const concluidos = [
    e.salaoPreenchido && !e.pendencias.includes('TIME_ZONE'),
    !e.pendencias.includes('SCHEDULE') && !e.pendencias.includes('BUSINESS_HOURS'),
    e.servicos > 0 && e.servicosComRegua > 0,
    e.profissionais > 0 && !e.pendencias.includes('SERVICE_PROFESSIONAL'),
  ].map(concluido => e.completo === true || concluido)
  const primeiroPendente = concluidos.indexOf(false)
  return { concluidos, retomada: (primeiroPendente === -1 ? 4 : primeiroPendente) as Passo }
}

/** Retoma no primeiro passo pendente, ou em “Link pronto” quando todos estiverem concluídos. */
export function passoDeRetomada(e: EstadoDoSalao): Passo {
  return progressoDoOnboarding(e).retomada
}

/** Fusos do Brasil oferecidos no primeiro acesso (único lugar onde o fuso é escolhido; Thyago, 2026-10-30). */
export const FUSOS: ReadonlyArray<readonly [string, string]> = [
  ['America/Sao_Paulo', 'São Paulo (UTC−3)'],
  ['America/Bahia', 'Salvador (UTC−3)'],
  ['America/Fortaleza', 'Fortaleza (UTC−3)'],
  ['America/Belem', 'Belém (UTC−3)'],
  ['America/Manaus', 'Manaus (UTC−4)'],
  ['America/Cuiaba', 'Cuiabá (UTC−4)'],
  ['America/Rio_Branco', 'Rio Branco (UTC−5)'],
  ['America/Noronha', 'Fernando de Noronha (UTC−2)'],
]

/** Senha do lab: 8 caracteres ou mais e não só números (o servidor exige 6; a tela pede o do lab). */
export function regrasDaSenha(senha: string): { tamanho: boolean; naoSoNumero: boolean } {
  return { tamanho: senha.length >= 8, naoSoNumero: senha.length > 0 && !/^\d+$/.test(senha) }
}
