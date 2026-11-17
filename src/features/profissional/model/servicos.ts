import { formatBRL } from '@/components/v3/money'

/** "45 min", "1 h", "1 h 30 min". */
export function duracao(minutos: number): string {
  const h = Math.floor(minutos / 60)
  const m = Math.round(minutos % 60)
  if (!h) return `${m} min`
  return m ? `${h} h ${m} min` : `${h} h`
}

/** R$ 90 e R$ 89,90 (B15). */
export const preco = (v: number) => formatBRL(v).replace(/,00$/, '')

/** "feito 1 vez", "feito 12 vezes"; null quando nunca foi feito (B2). */
export const vezes = (n: number) => (n > 0 ? `feito ${n} ${n === 1 ? 'vez' : 'vezes'}` : null)

/** "3 de 8 serviços do salão". */
export const contagem = (n: number, total: number) => `${n} de ${total} ${total === 1 ? 'serviço' : 'serviços'} do salão`
