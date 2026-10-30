'use client'

import * as React from 'react'
import { ArrowRightIcon, CalendarCheckIcon, Loader2Icon } from 'lucide-react'
import { toast } from 'sonner'

import { Pill, PillGroup, SidePanel } from '@/components/v3'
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

      {recusa ? (
        <p role="alert" data-slot="remarcar-recusa" className="mt-4 rounded-tile bg-red-50 p-3 text-[13px] text-red">
          {explicarRecusa(recusa, 'remarcar')}
        </p>
      ) : null}

      <div className="sticky bottom-0 mt-6 flex gap-2.5 bg-gradient-to-t from-white via-white/95 to-transparent pt-3 pb-1">
        <button type="button" onClick={onClose} className={cn('min-h-12 rounded-full bg-tile-2 px-5 text-[14px] font-semibold text-ink', focusRing)}>
          Manter como está
        </button>
        <button
          type="button"
          disabled={!mudou || enviando}
          aria-busy={enviando}
          onClick={comando.status === 'uncertain' ? () => void comando.retry() : confirmar}
          className={cn('inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-action px-5 text-[15px] font-semibold text-white disabled:opacity-50', focusRing)}
        >
          {enviando ? <Loader2Icon className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <CalendarCheckIcon className="size-4" aria-hidden="true" />}
          {comando.status === 'uncertain' ? 'Tentar de novo' : 'Remarcar'}
        </button>
      </div>
    </div>
  )
}

/**
 * Remarcar (lab `desk-09`). O arraste só PROPÕE: este painel mostra De/Para e só grava quando a pessoa confirma.
 * Conflito (409) ou horário inválido: o atendimento continua onde estava e o painel explica.
 */
export function PainelRemarcar(props: Props) {
  const { pedido, onClose } = props
  return (
    <SidePanel
      open={pedido !== null}
      onOpenChange={(a) => !a && onClose()}
      title="Remarcar"
      description={pedido ? `${pedido.bloco.cliente} · ${pedido.bloco.servico}` : undefined}
    >
      {pedido ? <Corpo key={`${pedido.bloco.id}|${pedido.destino?.profissionalId}|${pedido.destino?.hora}`} {...props} pedido={pedido} /> : null}
    </SidePanel>
  )
}
