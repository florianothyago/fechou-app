import { CheckIcon, CircleHelpIcon } from 'lucide-react'
import { Money, formatBRL } from '@/components/v3'
import { cn } from '@/lib/utils'
import { receiptTip, type ClosingActor, type ClosingAppointment, type ClosingReceipt, type ClosingReturnSuggestion } from '../api/fechamento-contract'
import { ResultValue, Step } from '../components/fechamento-campos'
import { formatRepasseInfo } from '../components/fechamento-previa'
import { METHOD_LABEL, formatReturnOption } from '../model/fechamento-opcoes'
// Resultado do fechamento e sugestão de retorno, saído de `screens/fluxo-fechamento.tsx` (UI-FUND-04 D1, só movimento).

export function ClosingResult({ appointment, role, receipt, sentPayment, refreshFailed, suggestion, selectedReturn, onSelectReturn }: {
  appointment: ClosingAppointment
  role: ClosingActor['role']
  receipt: ClosingReceipt | null
  /** Forma enviada no comando: o recibo projetado da profissional e da recepcionista não a traz. */
  sentPayment?: string
  refreshFailed: boolean
  suggestion?: ClosingReturnSuggestion | null
  selectedReturn?: string | null
  onSelectReturn?: (horario: string | null) => void
}) {
  const ok = receipt !== null
  const methodLabel = METHOD_LABEL[(ok ? receipt.formaPagamento ?? sentPayment : sentPayment) ?? ''] ?? null
  const isProfessional = role === 'profissional'
  const repasse = formatRepasseInfo(receipt?.proximoRepasse)
  const gain = ok ? (isProfessional ? receipt.minhaParte ?? null : receipt.valorTotal) : null
  const tip = ok ? receiptTip(receipt) : null
  const clientFirstName = appointment.client.trim().split(/\s+/)[0] || 'cliente'
  return (
    <section aria-label={ok ? 'Recibo do atendimento' : 'Fechamento sem confirmação'} aria-live="polite" className="pt-2">
      <div className="flex flex-col items-center text-center">
        <span
          className={cn('grid size-[92px] place-items-center rounded-full text-white shadow-float', ok ? '' : 'bg-amber')}
          style={ok ? { background: 'linear-gradient(135deg, #8C73D6, #A68BE0 50%, #EC9097)' } : undefined}
        >
          {ok ? <CheckIcon className="size-11" strokeWidth={2.6} aria-hidden="true" /> : <CircleHelpIcon className="size-10" strokeWidth={2.2} aria-hidden="true" />}
        </span>
        <h2 className="mt-5 text-[24px] font-semibold tracking-[-0.025em] text-ink">{ok ? 'Comanda fechada' : 'Não sabemos se gravou'}</h2>
        <p className="mt-1 text-body text-ink-2">
          {ok ? [appointment.client, methodLabel].filter(Boolean).join(' · ') : 'Não feche de novo. Verifique primeiro para não cobrar duas vezes.'}
        </p>
        {ok ? (
          <>
            <div className="mt-4 flex items-baseline gap-2 text-purple-ink">
              <span className="text-display-sm font-light">+</span>
              <Money value={gain} className="text-hero" />
            </div>
            <p className="text-label text-ink-2">{isProfessional ? 'para você, já com a gorjeta' : 'recebidos no caixa de hoje'}</p>
          </>
        ) : null}
      </div>

      <ol className="mt-6 rounded-tile bg-tile p-4 shadow-lift ring-1 ring-inset ring-ink/7">
        {ok ? (
          <>
            <Step
              state="done"
              title="Comanda fechada"
              detail={`${methodLabel ?? 'Pagamento'} · gravada uma vez`}
              tag="Fechado"
            />
            {role === 'recepcionista' ? (
              <Step state="done" title="Divisão gravada" detail="Feita pelo servidor, pela régua do serviço" last />
            ) : (
              <>
                <Step
                  state="done"
                  title="Divisão gravada"
                  detail={isProfessional
                    ? receipt.minhaParte !== undefined ? `Sua parte: ${formatBRL(receipt.minhaParte)}` : 'Sua parte aparece em Ganhos'
                    : receipt.comissao ? `Salão ${formatBRL(receipt.comissao.lucroSalao)} · profissionais ${formatBRL(receipt.comissao.totalProfissional)}` : 'Feita pelo servidor'}
                />
                <Step
                  state="current"
                  title="Repasse previsto"
                  detail={isProfessional ? (repasse ? repasse.resultRepasse : 'Pix · repasse previsto') : 'Em Financeiro › Repasses'}
                  tag={isProfessional && repasse ? 'Hoje' : undefined}
                />
                <Step state="todo" title="Recebido" detail="Aparece no extrato" last />
              </>
            )}
          </>
        ) : (
          <>
            <Step state="done" title="Comanda enviada" detail={methodLabel ?? 'Pagamento escolhido'} />
            <Step state="unsure" title="Gravação sem resposta" detail="A conexão caiu antes da confirmação" tag="Sem resposta" />
            <Step state="todo" title="Divisão" detail="Aguardando verificação" last />
          </>
        )}
      </ol>

      {ok && suggestion && suggestion.horarios.length > 0 ? (
        <div className="mt-6 text-left">
          <h3 className="text-[16px] font-semibold tracking-[-0.015em] text-ink">
            Já agendar o retorno da {clientFirstName}?
          </h3>
          <p className="mt-0.5 mb-2.5 text-label text-ink-3">
            Ela costuma voltar a cada {suggestion.ritmoSemanas} {suggestion.ritmoSemanas === 1 ? 'semana' : 'semanas'}
          </p>
          <div className="flex gap-2" role="group" aria-label="Sugestões de retorno">
            {suggestion.horarios.map(horario => {
              const opt = formatReturnOption(horario)
              const active = selectedReturn === horario
              return (
                <button
                  key={horario}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectReturn?.(active ? null : horario)}
                  className={cn(
                    'flex-1 rounded-card bg-tile py-2.5 px-1 text-center font-semibold transition-all shadow-lift',
                    active
                      ? 'ring-2 ring-purple text-purple-ink shadow-[0_8px_20px_-10px_rgba(144,122,214,0.6)]'
                      : 'text-ink ring-1 ring-inset ring-ink/8 hover:bg-tile-2',
                  )}
                >
                  <span className="block text-body-sm">{opt.date}</span>
                  <small className={cn('block text-micro font-normal mt-0.5', active ? 'text-purple-ink/80' : 'text-ink-3')}>
                    {opt.weekday} · {opt.time}
                  </small>
                </button>
              )
            })}
          </div>
        </div>
      ) : null}

      {ok && role === 'gestor' ? (
        <dl aria-label="Valores gravados" className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 rounded-tile bg-tile-2 p-4 text-body-sm">
          <ResultValue label="Total recebido" value={receipt.valorTotal} />
          <ResultValue label="Gorjeta" value={tip} />
          {receipt.descontoAplicado > 0 ? <ResultValue label="Desconto" value={receipt.descontoAplicado} /> : null}
          {receipt.comissao ? (
            <>
              <ResultValue label="Salão" value={receipt.comissao.lucroSalao} />
              <ResultValue label="Total profissional" value={receipt.comissao.totalProfissional} />
            </>
          ) : null}
          {receipt.reguaUsada ? <div className="col-span-2 text-meta text-ink-2">Régua: {receipt.reguaUsada}</div> : null}
        </dl>
      ) : null}

      {refreshFailed ? (
        <p role="status" className="mt-3 text-label text-amber-ink">Fechamento confirmado. A agenda não atualizou; recarregue a tela. Não repita o fechamento.</p>
      ) : null}
    </section>
  )
}
