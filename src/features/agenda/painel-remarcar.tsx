'use client'

import * as React from 'react'
import { ArrowRightIcon, CalendarCheckIcon, Loader2Icon, MessageSquareIcon } from 'lucide-react'
import { toast } from 'sonner'

import { Pill, PillGroup, Sheet3, SidePanel } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/features/inicio/avatar'
import { dataExtensa, primeiroNome } from '@/features/inicio/hoje-model'
import type { ShellMe } from '@/features/shell/shell-session'
import { cn } from '@/lib/utils'
import { faixaTexto, type BlocoDoDia } from './agenda-model'
import { explicarRecusa, useComandoReagendar } from './comandos-balcao'
import type { ProfissionalRef } from './painel-marcar'
import { QuandoPicker, type EscolhaDeHorario } from './quando-picker'
import { useSessaoDaAgenda } from './use-agenda-dados'

export interface PedidoDeRemarcar {
  bloco: BlocoDoDia
  /** Data em que o atendimento está hoje. */
  dataAtual: string
  /** Destino já escolhido pelo arraste (mouse ou teclado). `null` quando abriu pelo botão Remarcar. */
  destino: { profissionalId: string; data: string; hora: string } | null
}

interface Props {
  pedido: PedidoDeRemarcar | null
  onClose: () => void
  me: ShellMe
  profissionais: readonly ProfissionalRef[]
  hoje: string
  agoraMin: number | null
}

const hm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

function Corpo({ pedido, onClose, me, profissionais, hoje, agoraMin }: Props & { pedido: PedidoDeRemarcar }) {
  const { bloco, dataAtual, destino } = pedido
  const sessao = useSessaoDaAgenda()
  const scope = React.useMemo(() => ({ salonId: me.salonId, userId: me.id }), [me.salonId, me.id])
  const [profId, setProfId] = React.useState(destino?.profissionalId ?? bloco.profissionalId)
  const [quando, setQuando] = React.useState<EscolhaDeHorario>({ data: destino?.data ?? dataAtual, hora: destino?.hora ?? null })
  const duracao = bloco.fim - bloco.inicio
  const atual = profissionais.find((p) => p.id === bloco.profissionalId)
  const novo = profissionais.find((p) => p.id === profId)

  const comando = useComandoReagendar(scope, bloco.id, () => {
    toast(`${primeiroNome(bloco.cliente)} remarcada para ${quando.hora}.`)
    onClose()
  })
  const mudou = !!quando.hora && (profId !== bloco.profissionalId || quando.data !== dataAtual || quando.hora !== hm(bloco.inicio))
  const enviando = comando.status === 'sending'
  const recusa = comando.status === 'rejected' ? comando.error : null

  const confirmar = () => {
    if (!mudou || !quando.hora) return
    void comando.execute({
      agendamentoId: bloco.id,
      novaDataHora: `${quando.data}T${quando.hora}`,
      ...(profId !== bloco.profissionalId ? { profissionalId: profId } : {}),
    })
  }

  return (
    <div data-slot="painel-remarcar" className="flex min-h-full flex-col">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-tile bg-tile p-4 shadow-lift ring-1 ring-inset ring-ink/7">
        <div>
          <span className="text-[12px] text-ink-2">De</span>
          <b className="block text-[17px] font-semibold text-ink">{faixaTexto(bloco.inicio, bloco.fim)}</b>
          <span className="text-[12px] text-ink-2">
            {dataExtensa(dataAtual)} com {atual ? primeiroNome(atual.nome) : '—'}
          </span>
        </div>
        <ArrowRightIcon className="size-4 text-purple-d" aria-hidden="true" />
        <div>
          <span className="text-[12px] text-ink-2">Para</span>
          <b className="block text-[17px] font-semibold text-ink" data-slot="remarcar-para">
            {quando.hora ? faixaTexto(parseInt(quando.hora.slice(0, 2)) * 60 + parseInt(quando.hora.slice(3, 5)), parseInt(quando.hora.slice(0, 2)) * 60 + parseInt(quando.hora.slice(3, 5)) + duracao) : '—'}
          </b>
          <span className="text-[12px] text-ink-2">{quando.hora ? `${dataExtensa(quando.data)} com ${novo ? primeiroNome(novo.nome) : '—'}` : 'escolha abaixo'}</span>
        </div>
      </div>

      {profissionais.length > 1 ? (
        <>
          <div className="mt-5 mb-2 px-0.5 text-[13px] font-medium text-ink-2">Com quem</div>
          <PillGroup label="Com quem">
            {profissionais.map((p) => (
              <Pill key={p.id} pressed={p.id === profId} icon={<Avatar nome={p.nome} tamanho={26} />} onClick={() => { setProfId(p.id); setQuando((q) => ({ ...q, hora: null })) }}>
                {primeiroNome(p.nome)}
              </Pill>
            ))}
          </PillGroup>
        </>
      ) : null}

      <div className="mt-5 mb-2 px-0.5 text-[13px] font-medium text-ink-2">Quando</div>
      <QuandoPicker salaoId={me.salonId} slug={sessao.data?.slug ?? null} profissionalId={profId} duracaoMin={duracao} hoje={hoje} agoraMin={agoraMin} valor={quando} onChange={setQuando} />

      <div className="mt-4 flex items-center gap-3 rounded-[18px] bg-white/90 p-3.5 shadow-sm ring-1 ring-ink/7">
        <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-purple-50 text-purple-d">
          <MessageSquareIcon className="size-[18px]" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <b className="block text-[13.5px] font-semibold text-ink">
            {primeiroNome(bloco.cliente)} recebe o aviso da mudança
          </b>
          <span className="block text-[11.5px] text-ink-3">
            Mensagem de remarcação com o novo dia, hora e profissional.
          </span>
        </div>
      </div>

      {recusa ? (
        <p role="alert" data-slot="remarcar-recusa" className="mt-4 rounded-tile bg-red-50 p-3 text-[13px] text-red">
          {explicarRecusa(recusa, 'remarcar')}
        </p>
      ) : null}

      <div className="sticky bottom-0 mt-6 flex gap-2.5 bg-gradient-to-t from-white via-white/95 to-transparent pt-3 pb-1">
        <button
          type="button"
          onClick={onClose}
          className={cn('min-h-12 rounded-full bg-white/90 px-5 text-[14px] font-semibold text-ink shadow-sm ring-1 ring-ink/7 hover:bg-white transition', focusRing)}
        >
          Manter como está
        </button>
        <button
          type="button"
          disabled={!mudou || enviando}
          aria-busy={enviando}
          onClick={comando.status === 'uncertain' ? () => void comando.retry() : confirmar}
          className={cn('inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#907AD6] to-[#7B63C7] px-5 text-[15px] font-semibold text-white shadow-[0_4px_14px_rgba(144,122,214,.35)] hover:brightness-105 disabled:opacity-50 transition', focusRing)}
        >
          {enviando ? <Loader2Icon className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <CalendarCheckIcon className="size-4" aria-hidden="true" />}
          {comando.status === 'uncertain' ? 'Tentar de novo' : 'Remarcar'}
        </button>
      </div>
    </div>
  )
}

export interface PainelRemarcarProps extends Props {
  modo?: 'side' | 'sheet'
}

/**
 * Remarcar (lab `desk-09`). O arraste só PROPÕE: este painel mostra De/Para e só grava quando a pessoa confirma.
 * Conflito (409) ou horário inválido: o atendimento continua onde estava e o painel explica.
 */
export function PainelRemarcar(props: PainelRemarcarProps) {
  const { pedido, onClose, modo } = props
  const corpo = pedido ? <Corpo key={`${pedido.bloco.id}|${pedido.destino?.profissionalId}|${pedido.destino?.hora}`} {...props} pedido={pedido} /> : null
  const descricao = pedido ? `${pedido.bloco.cliente} · ${pedido.bloco.servico}` : undefined

  if (modo === 'sheet') {
    return (
      <Sheet3
        open={pedido !== null}
        onOpenChange={(a) => !a && onClose()}
        title="Remarcar"
        description={descricao}
      >
        {corpo}
      </Sheet3>
    )
  }

  return (
    <SidePanel
      open={pedido !== null}
      onOpenChange={(a) => !a && onClose()}
      title="Remarcar"
      description={descricao}
    >
      {corpo}
    </SidePanel>
  )
}
