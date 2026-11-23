'use client'

import * as React from 'react'
import { LockIcon, ReceiptTextIcon } from 'lucide-react'

import { SidePanel, formatBRL } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import type { CommandScope } from '@/features/shared/commands/command-intent'
import { cn } from '@/lib/utils'
import {
  FORMAS,
  FORMA_DICA,
  FORMA_ROTULO,
  MOTIVOS,
  esperadoDe,
  explicarRecusaDoCaixa,
  lerValor,
  valorDoCampo,
  type FinanceiroDia,
  type Forma,
} from '../api/caixa-contract'
import { Faixa, IconeForma } from '../components/pecas'
import { useFecharCaixa, usePreviaConferencia } from '../hooks/use-caixa'

/** Campos iniciais como no lab: Pix e cartões já vêm com o esperado; o dinheiro da gaveta é contado à mão. */
function camposIniciais(dia: FinanceiroDia): Record<Forma, string> {
  return Object.fromEntries(FORMAS.map((f) => [f, f === 'dinheiro' ? '' : valorDoCampo(esperadoDe(dia, f))])) as Record<Forma, string>
}

function textoDaDiferenca(d: number | null): { texto: string; tom: 'neutro' | 'ok' | 'ruim' } {
  if (d === null) return { texto: '—', tom: 'neutro' }
  if (d === 0) return { texto: 'confere', tom: 'ok' }
  return { texto: `${d > 0 ? 'sobra' : 'falta'} ${formatBRL(Math.abs(d))}`, tom: 'ruim' }
}

/**
 * Fechar o caixa (lab `desk-26`): conferência das cinco formas do contrato, diferença na hora enquanto digita,
 * motivo obrigatório quando não confere e registro imutável depois de fechado. O servidor recalcula tudo.
 */
export function PainelFecharCaixa({
  dia,
  dataExtensa,
  scope,
  open,
  onOpenChange,
  onFecharComanda,
}: {
  dia: FinanceiroDia
  dataExtensa: string
  scope: CommandScope | null
  open: boolean
  onOpenChange: (open: boolean) => void
  /** "Fechar agora" de uma comanda sem fechamento: abre o fechamento da comanda no painel. */
  onFecharComanda?: (agendamentoId: string) => void
}) {
  const [campos, setCampos] = React.useState<Record<Forma, string>>(() => camposIniciais(dia))
  const [motivo, setMotivo] = React.useState<string | null>(null)
  const comando = useFecharCaixa(scope, dia.data, () => onOpenChange(false))

  const valores = FORMAS.map((f) => ({ forma: f, informado: lerValor(campos[f]), esperado: esperadoDe(dia, f) }))
  const vazio = valores.some((v) => v.informado === null)
  // A diferença vem do servidor; só pergunta quando as cinco formas estão preenchidas e a digitação parou.
  const digitado = vazio ? null : valores.map((v) => ({ forma: v.forma, informado: v.informado as number }))
  const [paraPrevia, setParaPrevia] = React.useState(digitado)
  const textoDigitado = JSON.stringify(digitado)
  React.useEffect(() => {
    const t = setTimeout(() => setParaPrevia(JSON.parse(textoDigitado) as typeof digitado), 300)
    return () => clearTimeout(t)
  }, [textoDigitado])
  const previa = usePreviaConferencia(dia.data, paraPrevia)
  const previaAtual = previa.data && !previa.isPlaceholderData && textoDigitado === JSON.stringify(paraPrevia) ? previa.data : null
  const diferencaDe = (f: Forma) => previaAtual?.formas.find((x) => x.forma === f)?.diferenca ?? null
  const temDiferenca = previaAtual ? previaAtual.formas.some((x) => x.diferenca !== 0) : false
  const ocupado = ['prepared', 'sending'].includes(comando.status)
  const incerto = comando.status === 'uncertain'
  const pode = !vazio && previaAtual !== null && (!temDiferenca || motivo !== null) && !ocupado && !incerto

  const rotulo = ocupado
    ? 'Fechando…'
    : vazio
      ? 'Informe o que foi contado'
      : previaAtual === null
        ? 'Conferindo…'
        : temDiferenca && !motivo
        ? 'Escolha o motivo da diferença'
        : 'Fechar o caixa de hoje'

  function fechar() {
    if (!pode) return
    void comando.execute({
      data: dia.data,
      formas: valores.map((v) => ({ forma: v.forma, informado: v.informado as number })),
      ...(temDiferenca && motivo ? { motivo } : {}),
    })
  }

  const abertas = dia.comandasAbertas

  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      title="Fechar o caixa"
      description={dataExtensa}
      footer={
        <div className="space-y-2">
          {comando.error && !incerto ? (
            <p role="alert" className="text-body-sm text-red-ink">
              {explicarRecusaDoCaixa(comando.error)}
            </p>
          ) : null}
          {incerto ? (
            <div role="alert" className="space-y-2">
              <p className="text-body-sm text-ink-2">A resposta se perdeu. O caixa pode ou não ter sido fechado; repetir não fecha duas vezes.</p>
              <button
                type="button"
                onClick={() => void comando.retry()}
                className={cn('min-h-[52px] w-full rounded-full bg-tile-2 text-title-sm font-semibold text-ink', focusRing)}
              >
                Tentar de novo
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={fechar}
              disabled={!pode}
              className={cn(
                'min-h-[52px] w-full rounded-full bg-action text-title-sm font-semibold text-white transition-colors hover:bg-action-h disabled:opacity-50 disabled:hover:bg-action',
                focusRing,
              )}
            >
              {rotulo}
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        {abertas.length > 0 ? (
          <Faixa
            icone={<ReceiptTextIcon aria-hidden="true" />}
            tom="coral"
            titulo={abertas.length === 1 ? '1 comanda sem fechamento' : `${abertas.length} comandas sem fechamento`}
            acao={
              <button
                type="button"
                onClick={() => onFecharComanda?.(abertas[0].agendamentoId)}
                className={cn('inline-flex min-h-10 shrink-0 items-center rounded-full bg-tile-2 px-4 text-body-sm font-semibold text-ink', focusRing)}
              >
                Fechar agora
              </button>
            }
          >
            {abertas.map((a) => `${a.cliente.nome} · ${a.profissional.nome}`).join('; ')}. Feche antes ou{' '}
            {abertas.length === 1 ? 'ela fica marcada' : 'elas ficam marcadas'} como pendente no registro do dia.
          </Faixa>
        ) : null}

        <div>
          <div className="mx-0.5 mb-2 text-body-sm text-ink-2">Conferência por forma de pagamento</div>
          <div className="divide-y divide-ink/8 rounded-tile bg-tile px-3.5 shadow-lift ring-1 ring-inset ring-ink/7">
            {valores.map(({ forma, informado, esperado }) => {
              const d = textoDaDiferenca(informado === null ? null : diferencaDe(forma))
              const id = `caixa-${forma}`
              return (
                <div key={forma} className="flex items-center gap-3 py-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-tile-2 text-ink-2 [&_svg]:size-4">
                    <IconeForma forma={forma} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <b className="block text-body-lg font-semibold text-ink">{FORMA_ROTULO[forma]}</b>
                    <span className="block text-caption leading-snug text-ink-3">
                      {FORMA_DICA[forma]}
                      {forma === 'dinheiro' ? ` · troco inicial ${formatBRL(dia.trocoInicial)}` : null}
                    </span>
                  </div>
                  <div className="shrink-0 text-right">
                    <small className="block text-micro text-ink-3">esperado</small>
                    <b className="text-body-lg font-semibold text-ink tabular-nums">{formatBRL(esperado)}</b>
                  </div>
                  <label htmlFor={id} className="w-[92px] shrink-0">
                    <small className="block text-right text-micro text-ink-3">{forma === 'dinheiro' ? 'contado' : 'informado'}</small>
                    <input
                      id={id}
                      inputMode="decimal"
                      placeholder="0,00"
                      aria-label={`${FORMA_ROTULO[forma]} ${forma === 'dinheiro' ? 'contado' : 'informado'}`}
                      value={campos[forma]}
                      disabled={ocupado || incerto}
                      onChange={(e) => setCampos((c) => ({ ...c, [forma]: e.target.value }))}
                      className={cn('h-10 w-full rounded-xl bg-white px-2.5 text-right text-title-sm text-ink tabular-nums ring-1 ring-inset ring-ink/12', focusRing)}
                    />
                  </label>
                  <span
                    aria-live="polite"
                    className={cn(
                      'w-[86px] shrink-0 text-right text-label font-semibold',
                      d.tom === 'ok' ? 'text-green-ink' : d.tom === 'ruim' ? 'text-coral-ink' : 'text-ink-3',
                    )}
                  >
                    {d.texto}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        {temDiferenca ? (
          <fieldset>
            <legend className="mx-0.5 mb-2 text-body-sm text-ink-2">Motivo da diferença</legend>
            <div className="flex flex-wrap gap-2">
              {MOTIVOS.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={motivo === m}
                  onClick={() => setMotivo(m)}
                  disabled={ocupado || incerto}
                  className={cn(
                    'inline-flex min-h-9 items-center rounded-full bg-tile px-3.5 text-body-sm font-medium text-ink-2 shadow-lift ring-1 ring-inset ring-ink/7',
                    motivo === m && 'font-semibold text-purple-ink ring-2 ring-purple',
                    focusRing,
                  )}
                >
                  {m}
                </button>
              ))}
            </div>
            <p className="mt-2 text-meta text-ink-3">A diferença fica registrada no fechamento com o motivo. Nada é corrigido escondido.</p>
          </fieldset>
        ) : null}

        <Faixa icone={<LockIcon aria-hidden="true" />} tom="roxo" titulo="Depois de fechado, o registro não muda">
          Pagamento lançado depois entra identificado no caixa de amanhã. Correção vira ajuste, nunca edição.
        </Faixa>
      </div>
    </SidePanel>
  )
}
