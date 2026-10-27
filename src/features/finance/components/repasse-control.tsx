'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useCommandController } from '@/features/shared/commands/use-command-controller'
import type { CommandScope } from '@/features/shared/commands/command-intent'
import { payProfessional } from '../clients/financial-client'
import type { BalanceItem, PaymentReceipt } from '../clients/financial-client'

const FIELDS = ['profissionalId', 'valor'] as const
const format = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export function RepasseControl({ item, scope, onConfirmed, isDay }: {
  item: BalanceItem; scope: CommandScope | null; onConfirmed: (receipt: PaymentReceipt) => Promise<void>; isDay: boolean
}) {
  const [value, setValue] = useState<string | null>(null)
  const [validation, setValidation] = useState('')
  const command = useCommandController({ scope, lane: `repasse:${item.profissionalId}`, allowedFields: FIELDS, send: payProfessional, onConfirmed })
  const pending = ['prepared', 'sending', 'uncertain'].includes(command.status)
  const confirmed = command.status === 'confirmed'
  const amount = Number(value ?? item.saldoAPagar)
  const execute = () => {
    if (!Number.isFinite(amount) || amount < 0.01) { setValidation('Informe um valor válido para o repasse.'); return }
    if (amount > item.saldoAPagar) { setValidation('Valor informado excede o saldo disponível.'); return }
    setValidation('')
    void command.execute({ profissionalId: item.profissionalId, valor: Math.round(amount * 100) / 100 })
  }
  if (!pending && !confirmed && item.saldoAPagar <= 0 && !command.error) return null
  const error = validation || (command.error ? 'Não foi possível concluir a tentativa. Confira a mensagem abaixo antes de continuar.' : '')
  return <div className="w-full sm:w-auto min-w-0 space-y-2" aria-label={`Repasse para ${item.nome}`}>
    {!pending && !confirmed && <div className="flex flex-wrap items-end gap-2">
      <label htmlFor={`valor-repasse-${item.profissionalId}`} className="text-xs">Repasse parcial
        <input id={`valor-repasse-${item.profissionalId}`} aria-label="Valor do repasse" type="number" min="0.01" step="0.01" max={item.saldoAPagar}
          value={value ?? item.saldoAPagar} onChange={event => setValue(event.target.value)}
          className={`block mt-1 h-9 w-28 rounded-md border px-2 text-base ${isDay ? 'border-gray-200 bg-white' : 'border-white/10 bg-[#1F232B] text-white'}`} />
      </label>
      <Button type="button" size="sm" disabled={!scope || !command.hydrated} onClick={execute}>Pagar</Button>
    </div>}
    {pending && <div role="status" aria-live="polite" className="text-sm space-y-2">
      <p>{command.status === 'sending' ? 'Confirmando repasse…' : 'Repasse pendente de confirmação. Retome esta mesma tentativa para conferir o resultado.'}</p>
      <p>Valor desta tentativa: {format(Number(command.intent?.payload.valor ?? 0))}</p>
      {command.status !== 'sending' && <Button type="button" size="sm" onClick={() => void command.retry()}>Retomar repasse</Button>}
    </div>}
    {confirmed && command.receipt && <div role="status" aria-live="polite" className="text-sm space-y-2">
      <p>Repasse confirmado: {format(command.receipt.valorRepasse)} para {command.receipt.profissional}.</p>
      <p>Saldo após este repasse: {format(command.receipt.saldoRestante)}.</p>
      {command.refreshError && <p role="alert">O repasse foi confirmado, mas não foi possível atualizar os saldos. Atualize a página para consultar os valores atuais.</p>}
      {!command.refreshError && item.saldoAPagar > 0 && <Button type="button" size="sm" onClick={() => { command.clear(); setValue(null) }}>Novo repasse</Button>}
    </div>}
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    {command.error && <p className="text-xs">{command.error.name === 'HttpError' ? command.error.message : 'Não foi possível recuperar esta tentativa com segurança. Não faça outro pagamento antes de conferir o extrato.'}</p>}
  </div>
}
