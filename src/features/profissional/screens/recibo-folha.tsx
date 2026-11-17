'use client'

import * as React from 'react'
import { useGanhos } from '../hooks/use-ganhos'
import { CheckIcon } from 'lucide-react'

import { Money, ReadStateView, Sheet3, formatBRL } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/components/v3/avatar'
import { dataCurta, horaDe } from '@/features/shared/formato'
import { cn } from '@/lib/utils'
import { type Ganhos, type ReciboDeGanhos } from '../api/ganhos-contract'
import { quandoDoRepasse } from '../model/ganhos-model'

function Etapa({ feita, titulo, apoio }: { feita: boolean; titulo: string; apoio: string }) {
  return (
    <li className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className={cn(
          'mt-0.5 grid size-6 shrink-0 place-items-center rounded-full',
          feita ? 'bg-green text-white' : 'border-2 border-dashed border-purple-d/50 bg-tile',
        )}
      >
        {feita ? <CheckIcon className="size-3.5" strokeWidth={2.6} /> : null}
      </span>
      <div className="min-w-0">
        <b className="block text-body font-semibold text-ink">{titulo}</b>
        <span className="block text-label text-ink-2">{apoio}</span>
      </div>
    </li>
  )
}

/** Corpo do recibo (lab `pro:ganhos` folha `rc`): só a parte dela, nunca a divisão nem a parte do salão (BR-FIN-010). */
export function CorpoDoRecibo({ recibo, proximoRepasse, hoje }: { recibo: ReciboDeGanhos; proximoRepasse: Ganhos['proximoRepasse']; hoje: string }) {
  const saida = recibo.minhaParte < 0
  return (
    <div data-slot="pro-recibo">
      <div className="flex items-center gap-3">
        <Avatar nome={recibo.cliente.nome} tamanho={46} />
        <div className="min-w-0">
          <b className="block truncate text-title font-semibold text-ink">{recibo.cliente.nome}</b>
          <span className="block text-label text-ink-2">
            {recibo.servico.nome} · {dataCurta(recibo.data.slice(0, 10))} · {horaDe(recibo.data)}
          </span>
        </div>
      </div>
      <div className="mt-4 text-[36px] text-ink">
        <Money value={recibo.minhaParte} />
      </div>
      <p className="text-body-sm text-ink-2">{saida ? 'saída da sua conta (estorno)' : 'sua parte neste atendimento'}</p>
      {recibo.gorjeta > 0 ? <p className="mt-0.5 text-body-sm text-ink-2">inclui {formatBRL(recibo.gorjeta)} de gorjeta</p> : null}
      <ol aria-label="Etapas do recibo" className="mt-4 flex flex-col gap-3.5 rounded-tile bg-tile/90 p-4 shadow-lift ring-1 ring-inset ring-ink/7">
        <Etapa feita titulo="Comanda fechada" apoio={`${dataCurta(recibo.data.slice(0, 10))} · ${horaDe(recibo.data)} · gravada uma vez`} />
        <Etapa feita titulo="Divisão gravada" apoio={`Sua parte ${formatBRL(recibo.minhaParte)}`} />
        <Etapa
          feita={false}
          titulo="Repasse previsto"
          apoio={proximoRepasse ? `${quandoDoRepasse(proximoRepasse.quando, hoje)} · Pix` : 'Pix · o salão ainda não definiu a data'}
        />
      </ol>
    </div>
  )
}

interface ReciboFolhaProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: React.ReactNode
}

export function ReciboFolha({ open, onOpenChange, children }: ReciboFolhaProps) {
  return (
    <Sheet3
      open={open}
      onOpenChange={onOpenChange}
      title="Recibo"
      hideTitle
      footer={
        <button type="button" onClick={() => onOpenChange(false)} className={cn('rounded-full bg-tile-2 text-title-sm font-semibold text-ink', focusRing)}>
          Fechar
        </button>
      }
    >
      {children}
    </Sheet3>
  )
}

/**
 * Recibo aberto a partir do Histórico: o atendimento fechado é procurado nos ganhos do dia dele
 * (`GET /api/profissional/ganhos?periodo=dia`). Sem parte dela naquele dia (ex.: estornado), avisa em vez de mostrar R$ 0,00.
 */
export function ReciboDoAtendimento({ salaoId, agendamentoId, data, hoje }: { salaoId: string; agendamentoId: string; data: string; hoje: string }) {
  const { consulta, estado } = useGanhos(salaoId, 'dia', data)
  return (
    <ReadStateView state={estado} onRetry={() => void consulta.refetch()} errorTitle="Não foi possível abrir o recibo" rows={3}>
      {(ganhos) => {
        const recibo = ganhos.recibos.find((r) => r.agendamentoId === agendamentoId)
        if (!recibo) {
          return (
            <p className="rounded-tile bg-tile/90 p-4 text-body text-ink-2 shadow-lift ring-1 ring-inset ring-ink/7">
              Este atendimento não tem parte sua registrada no dia do pagamento.
            </p>
          )
        }
        return <CorpoDoRecibo recibo={recibo} proximoRepasse={ganhos.proximoRepasse} hoje={hoje} />
      }}
    </ReadStateView>
  )
}
