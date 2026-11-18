import { BanknoteIcon, CreditCardIcon, DiamondIcon } from 'lucide-react'

// Opções e conversões do fechamento, saídas de `screens/fluxo-fechamento.tsx` (UI-FUND-04 D1, só movimento).

export type Method = 'pix' | 'credito' | 'debito' | 'dinheiro'

export const METHODS: Array<{ id: Method; label: string; hint: string; icon: typeof DiamondIcon }> = [
  { id: 'pix', label: 'Pix', hint: 'na hora', icon: DiamondIcon },
  { id: 'credito', label: 'Crédito', hint: 'maquininha', icon: CreditCardIcon },
  { id: 'debito', label: 'Débito', hint: 'maquininha', icon: CreditCardIcon },
  { id: 'dinheiro', label: 'Dinheiro', hint: 'entra no caixa', icon: BanknoteIcon },
]

export const METHOD_LABEL: Record<string, string> = {
  pix: 'Pix', dinheiro: 'Dinheiro', debito: 'Débito', credito_vista: 'Crédito', credito_parcelado: 'Crédito parcelado',
}

export const TIP_OPTIONS = [
  { id: '0', label: 'Sem' }, { id: '10', label: 'R$ 10' }, { id: '20', label: 'R$ 20' },
  { id: '30', label: 'R$ 30' }, { id: 'outro', label: 'Outro' },
] as const
export type TipChoice = (typeof TIP_OPTIONS)[number]['id']

// Cores das partes da divisão no lab (`v3-pro.js` split): salão lilás, demais em tons fixos, executora roxa.
export const SALON_COLOR = '#C9C3EE'
export const ME_COLOR = '#907AD6'
export const OTHER_COLORS = ['#E7D2C0', '#F28482', '#C9B8F2', '#F3C9A0']

export const PREVIEW_DELAY_MS = 300

export function methodToPayment(method: Method | null, installments: boolean): string | null {
  if (!method) return null
  if (method === 'credito') return installments ? 'credito_parcelado' : 'credito_vista'
  return method
}

export function paymentToMethod(payment: string | undefined): Method | null {
  if (!payment) return null
  if (payment.startsWith('credito')) return 'credito'
  return (['pix', 'debito', 'dinheiro'] as string[]).includes(payment) ? payment as Method : null
}

export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? name
}

export const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
export const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** `YYYY-MM-DDTHH:mm` civil do salão → partes para o cartão; sem conversão de fuso. */
export function formatReturnOption(horario: string) {
  const [dia, hora] = horario.split('T')
  const [y, m, d] = dia.split('-').map(Number)
  return { date: `${String(d).padStart(2, '0')} ${MONTHS[m - 1]}`, weekday: WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()], time: hora.slice(0, 5) }
}

export function tipChoiceFor(value: string): TipChoice {
  if (!value) return '0'
  return (['10', '20', '30'] as string[]).includes(value) ? value as TipChoice : 'outro'
}
