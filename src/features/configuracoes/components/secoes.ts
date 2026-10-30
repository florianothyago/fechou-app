import type { LucideIcon } from 'lucide-react'
import {
  CalendarIcon,
  ClockIcon,
  CoinsIcon,
  HistoryIcon,
  HomeIcon,
  LayersIcon,
  SendIcon,
  ShieldCheckIcon,
  SparklesIcon,
  UsersIcon,
} from 'lucide-react'

export type SecaoId =
  | 'pendencias'
  | 'salao'
  | 'horarios'
  | 'escala'
  | 'agenda-online'
  | 'mensagens'
  | 'dinheiro'
  | 'acessos'
  | 'integracoes'
  | 'historico'

export interface SecaoDef {
  id: SecaoId
  rotulo: string
  icone: LucideIcon
  /** Palavras que a busca aceita (lab `SECS`), além do rótulo. */
  busca: string
}

/** Ordem e palavras de busca do lab (`v3-desk-cfg.js` SECS). */
export const SECOES: readonly SecaoDef[] = [
  { id: 'pendencias', rotulo: 'O que falta', icone: SparklesIcon, busca: 'pendências configuração completa fuso' },
  { id: 'salao', rotulo: 'Salão', icone: HomeIcon, busca: 'nome link slug fuso horário endereço reserva' },
  { id: 'horarios', rotulo: 'Horários e feriados', icone: ClockIcon, busca: 'funcionamento abre fecha feriado natal dia fechado horário especial' },
  { id: 'escala', rotulo: 'Escala da equipe', icone: UsersIcon, busca: 'profissional dias folga férias turno escala horário de trabalho' },
  { id: 'agenda-online', rotulo: 'Agenda online', icone: CalendarIcon, busca: 'link reserva janela dias à frente antecedência cancelar remarcar lista de espera' },
  { id: 'mensagens', rotulo: 'Mensagens', icone: SendIcon, busca: 'lembrete ritmo trava promoções aniversário reativação' },
  { id: 'dinheiro', rotulo: 'Dinheiro', icone: CoinsIcon, busca: 'troco caixa repasse gaveta' },
  { id: 'acessos', rotulo: 'Acessos', icone: ShieldCheckIcon, busca: 'login usuário recepcionista profissional permissão convite senha' },
  { id: 'integracoes', rotulo: 'Integrações', icone: LayersIcon, busca: 'whatsapp e-mail email conectar número' },
  { id: 'historico', rotulo: 'Histórico', icone: HistoryIcon, busca: 'alterações quem mudou registro' },
]

function semAcento(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

/** Seções cujo rótulo ou palavras casam com o que foi digitado (sem acento, sem maiúscula). */
export function filtrarSecoes(consulta: string): readonly SecaoDef[] {
  const q = semAcento(consulta.trim())
  if (!q) return SECOES
  return SECOES.filter((s) => semAcento(`${s.rotulo} ${s.busca}`).includes(q))
}
