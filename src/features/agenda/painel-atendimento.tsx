'use client'

import * as React from 'react'
import { BanIcon, CalendarClockIcon, CheckIcon, LockOpenIcon, UserXIcon } from 'lucide-react'
import { toast } from 'sonner'

import { PillTag, SidePanel, toastUndo, type PillTone } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/features/inicio/avatar'
import { BotaoComando, useDesfazerNaoVeio } from '@/features/inicio/comandos-agenda'
import { dataExtensa, primeiroNome } from '@/features/inicio/hoje-model'
import type { ShellMe } from '@/features/shell/shell-session'
import { cn } from '@/lib/utils'
import { faixaTexto, podeRemarcar, type BlocoDoDia, type SituacaoDoBloco } from './agenda-model'
import { useDesfazerBloqueio } from './comandos-balcao'

const ROTULO: Record<SituacaoDoBloco, { texto: string; tom: PillTone }> = {
  agendado: { texto: 'Agendado', tom: 'neutral' },
  em_atendimento: { texto: 'Em atendimento', tom: 'info' },
  finalizado: { texto: 'Fechado', tom: 'ok' },
  cancelado: { texto: 'Cancelado', tom: 'bad' },
  nao_compareceu: { texto: 'Não veio', tom: 'warn' },
  bloqueado: { texto: 'Bloqueado', tom: 'neutral' },
  outro: { texto: 'Atendimento', tom: 'neutral' },
}

interface Props {
  bloco: BlocoDoDia | null
  profissionalNome: string
  data: string
  /** `true` quando o dia aberto é hoje: só nele "Chegou" faz sentido. */
  ehHoje: boolean
  me: ShellMe
  onClose: () => void
  onRemarcar: (b: BlocoDoDia) => void
}

/** Atendimento aberto na Agenda: Chegou, não veio, cancelar, remarcar; bloqueio: liberar. Sem dinheiro. */
export function PainelAtendimento({ bloco, profissionalNome, data, ehHoje, me, onClose, onRemarcar }: Props) {
  const scope = React.useMemo(() => ({ salonId: me.salonId, userId: me.id }), [me.salonId, me.id])
  const desfazerNaoVeio = useDesfazerNaoVeio(scope)
  const liberar = useDesfazerBloqueio(scope)
  const [cancelando, setCancelando] = React.useState(false)
  React.useEffect(() => setCancelando(false), [bloco?.id])
  const st = bloco ? ROTULO[bloco.situacao] : null
  const primeiro = bloco ? primeiroNome(bloco.cliente) : ''

  return (
    <SidePanel
      open={bloco !== null}
      onOpenChange={(a) => !a && onClose()}
      title={bloco ? (bloco.situacao === 'bloqueado' ? 'Horário bloqueado' : cancelando ? `Cancelar o atendimento de ${primeiro}?` : bloco.cliente) : 'Atendimento'}
      description={bloco ? `${dataExtensa(data)} · ${faixaTexto(bloco.inicio, bloco.fim)} · com ${profissionalNome}` : undefined}
    >
      {bloco && st ? (
        bloco.situacao === 'bloqueado' ? (
          <div className="flex flex-col gap-3">
            <p className="rounded-tile bg-tile-2 p-3 text-[13.5px] text-ink-2">{bloco.observacoes && bloco.observacoes !== 'Bloqueio de Horario' ? bloco.observacoes : 'Ninguém consegue reservar nesse intervalo.'}</p>
            <button
              type="button"
              onClick={async () => {
                const ok = await liberar(bloco.id)
                toast(ok ? 'Horário liberado.' : 'Não foi possível liberar agora. A agenda continua como estava.')
                if (ok) onClose()
              }}
              className={cn('inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-tile-2 px-4 text-[14px] font-semibold text-ink', focusRing)}
            >
              <LockOpenIcon className="size-4" aria-hidden="true" />
              Liberar horário
            </button>
          </div>
        ) : cancelando ? (
          <div className="flex flex-col gap-2.5">
            <p className="text-[13.5px] text-ink-2">O horário fica livre para outra cliente.</p>
            <BotaoComando acao="cancelar" agendamentoId={bloco.id} scope={scope} rotulo="Cancelar atendimento" className="min-h-12 w-full bg-red text-white" aoConfirmar={() => { toast(`Atendimento de ${primeiro} cancelado`); onClose() }} />
            <button type="button" onClick={() => setCancelando(false)} className={cn('min-h-12 rounded-full bg-tile-2 px-4 text-[14px] font-semibold text-ink', focusRing)}>
              Voltar
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <Avatar nome={bloco.cliente} tamanho={48} />
              <div className="min-w-0 flex-1 text-[13.5px] text-ink-2">{[bloco.servico, ...bloco.adicionais].join(' + ')}</div>
              <PillTag tone={st.tom}>{st.texto}</PillTag>
            </div>
            {bloco.observacoes ? <p className="rounded-tile bg-tile-2 p-3 text-[13px] text-ink-2">{bloco.observacoes}</p> : null}
            {podeRemarcar(bloco.status) ? (
              <div className="flex flex-col gap-2.5">
                {ehHoje ? (
                  <BotaoComando acao="chegada" agendamentoId={bloco.id} scope={scope} rotulo="Chegou" icone={<CheckIcon className="size-4" aria-hidden="true" />} className="min-h-12 w-full bg-action text-white" aoConfirmar={() => { toast(`${primeiro} está na espera.`); onClose() }} />
                ) : null}
                <button type="button" onClick={() => onRemarcar(bloco)} className={cn('inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-tile-2 px-4 text-[14px] font-semibold text-ink', focusRing)}>
                  <CalendarClockIcon className="size-4" aria-hidden="true" />
                  Remarcar
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <BotaoComando
                    acao="no-show"
                    agendamentoId={bloco.id}
                    scope={scope}
                    rotulo="Não veio"
                    icone={<UserXIcon className="size-4" aria-hidden="true" />}
                    className="min-h-12 w-full bg-tile-2 text-ink"
                    aoConfirmar={() => {
                      const m = `${primeiro} marcada como não compareceu`
                      if (me.papel === 'gestor') toastUndo(m, () => void desfazerNaoVeio(bloco.id))
                      else toast(m)
                      onClose()
                    }}
                  />
                  <button type="button" onClick={() => setCancelando(true)} className={cn('inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full bg-tile-2 px-4 text-[13px] font-semibold text-red', focusRing)}>
                    <BanIcon className="size-4" aria-hidden="true" />
                    Cancelar
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        )
      ) : null}
    </SidePanel>
  )
}
