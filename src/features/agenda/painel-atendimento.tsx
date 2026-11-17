'use client'

import * as React from 'react'
import { BotaoComando } from '@/features/agenda/components/botao-comando'
import { BanIcon, CalendarClockIcon, CheckIcon, Loader2Icon, LockOpenIcon, ReceiptTextIcon, UserXIcon } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { PillTag, SidePanel, toastUndo, type PillTone } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { getClosingRecoveryAppointment } from '@/features/fechamento'
import type { ClosingAppointment } from '@/features/fechamento'
import { ClosingFlow } from '@/features/fechamento'
import { qk } from '@/features/shared/query'
import { Avatar } from '@/components/v3/avatar'
import { useDesfazerNaoVeio } from '@/features/agenda/hooks/use-comando-agenda'
import { dataExtensa, primeiroNome } from '@/features/shared/formato'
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
  const queryClient = useQueryClient()
  const [comanda, setComanda] = React.useState<ClosingAppointment | null>(null)
  const [comandaAberta, setComandaAberta] = React.useState(false)
  const [abrindo, setAbrindo] = React.useState(false)
  const [erroComanda, setErroComanda] = React.useState<string | null>(null)
  const [blocoAnteriorId, setBlocoAnteriorId] = React.useState(bloco?.id)
  if (blocoAnteriorId !== bloco?.id) {
    setBlocoAnteriorId(bloco?.id)
    setCancelando(false)
    setErroComanda(null)
  }
  const abrirComanda = async (b: BlocoDoDia) => {
    setAbrindo(true)
    setErroComanda(null)
    try {
      const c = await getClosingRecoveryAppointment(b.id)
      setComanda({
        id: c.id, client: c.client, service: c.service, serviceId: c.serviceId, price: c.price,
        additions: c.additions, itens: c.itens, clienteId: b.clienteId, time: b.hora,
        professional: { id: b.profissionalId, nome: profissionalNome },
      })
      setComandaAberta(true)
      onClose()
    } catch {
      setErroComanda('Não foi possível abrir a comanda. Tente de novo.')
    } finally {
      setAbrindo(false)
    }
  }
  const papelFechamento = me.papel === 'recepcionista' ? 'recepcionista' : 'gestor'
  const st = bloco ? ROTULO[bloco.situacao] : null
  const primeiro = bloco ? primeiroNome(bloco.cliente) : ''

  return (
    <>
    <SidePanel
      open={bloco !== null}
      onOpenChange={(a) => !a && onClose()}
      title={bloco ? (bloco.situacao === 'bloqueado' ? 'Horário bloqueado' : cancelando ? `Cancelar o atendimento de ${primeiro}?` : bloco.cliente) : 'Atendimento'}
      description={bloco ? `${dataExtensa(data)} · ${faixaTexto(bloco.inicio, bloco.fim)} · com ${profissionalNome}` : undefined}
    >
      {bloco && st ? (
        bloco.situacao === 'bloqueado' ? (
          <div className="flex flex-col gap-3">
            <p className="rounded-tile bg-tile-2 p-3 text-body text-ink-2">{bloco.observacoes && bloco.observacoes !== 'Bloqueio de Horario' ? bloco.observacoes : 'Ninguém consegue reservar nesse intervalo.'}</p>
            <button
              type="button"
              onClick={async () => {
                const ok = await liberar(bloco.id)
                toast(ok ? 'Horário liberado.' : 'Não foi possível liberar agora. A agenda continua como estava.')
                if (ok) onClose()
              }}
              className={cn('inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-tile-2 px-4 text-body-lg font-semibold text-ink', focusRing)}
            >
              <LockOpenIcon className="size-4" aria-hidden="true" />
              Liberar horário
            </button>
          </div>
        ) : cancelando ? (
          <div className="flex flex-col gap-2.5">
            <p className="text-body text-ink-2">O horário fica livre para outra cliente.</p>
            <BotaoComando acao="cancelar" agendamentoId={bloco.id} scope={scope} rotulo="Cancelar atendimento" className="min-h-12 w-full bg-red text-white" aoConfirmar={() => { toast(`Atendimento de ${primeiro} cancelado`); onClose() }} />
            <button type="button" onClick={() => setCancelando(false)} className={cn('min-h-12 rounded-full bg-tile-2 px-4 text-body-lg font-semibold text-ink', focusRing)}>
              Voltar
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <Avatar nome={bloco.cliente} tamanho={48} />
              <div className="min-w-0 flex-1 text-body text-ink-2">{[bloco.servico, ...bloco.adicionais].join(' + ')}</div>
              <PillTag tone={st.tom}>{st.texto}</PillTag>
            </div>
            {bloco.observacoes ? <p className="rounded-tile bg-tile-2 p-3 text-body-sm text-ink-2">{bloco.observacoes}</p> : null}
            {bloco.situacao === 'em_atendimento' && me.papel !== 'profissional' ? (
              <div>
                <button
                  type="button"
                  onClick={() => void abrirComanda(bloco)}
                  disabled={abrindo}
                  aria-busy={abrindo}
                  className={cn('inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-action-coral px-5 text-title-sm font-semibold text-white hover:bg-action-coral-h disabled:opacity-60', focusRing)}
                >
                  {abrindo ? <Loader2Icon className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <ReceiptTextIcon className="size-4" aria-hidden="true" />}
                  Fechar comanda
                </button>
                {erroComanda ? <p role="alert" className="mt-2 text-label text-red">{erroComanda}</p> : null}
              </div>
            ) : null}
            {podeRemarcar(bloco.status) ? (
              <div className="flex flex-col gap-2.5">
                {ehHoje ? (
                  <BotaoComando acao="chegada" agendamentoId={bloco.id} scope={scope} rotulo="Chegou" icone={<CheckIcon className="size-4" aria-hidden="true" />} className="min-h-12 w-full bg-action text-white" aoConfirmar={() => { toast(`${primeiro} está na espera.`); onClose() }} />
                ) : null}
                <button type="button" onClick={() => onRemarcar(bloco)} className={cn('inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-tile-2 px-4 text-body-lg font-semibold text-ink', focusRing)}>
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
                  <button type="button" onClick={() => setCancelando(true)} className={cn('inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full bg-tile-2 px-4 text-body-sm font-semibold text-red', focusRing)}>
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
    {comanda ? (
      <ClosingFlow
        key={`${scope.salonId}:${scope.userId}:${comanda.id}`}
        layout="panel"
        appointment={comanda}
        actor={{ role: papelFechamento }}
        scope={scope}
        open={comandaAberta}
        onOpenChange={setComandaAberta}
        loadAssignmentOptions={papelFechamento === 'gestor'}
        onConfirmed={async () => {
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: qk.inicio.todas(me.salonId) }),
            queryClient.invalidateQueries({ queryKey: qk.agenda.todas(me.salonId) }),
          ])
        }}
      />
    ) : null}
    </>
  )
}
