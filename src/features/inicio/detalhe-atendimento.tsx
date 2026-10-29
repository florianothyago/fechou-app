'use client'

import * as React from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { AlertTriangleIcon, CheckIcon, ClockIcon, UserXIcon } from 'lucide-react'
import { toast } from 'sonner'

import { PillTag, SidePanel, toastUndo } from '@/components/v3'
import type { CommandScope } from '@/features/shared/commands/command-intent'
import { requestJson } from '@/features/shared/http/request-json'
import { qk } from '@/features/shared/query'
import { BotaoComando } from './comandos-agenda'
import { Avatar } from './avatar'
import type { Hoje } from './hoje-contract'
import { horaDe, horaDoInstante, plural, primeiroNome, somarMinutos } from './hoje-model'
import { decodificarReciboAgenda } from './hoje-contract'

export type SituacaoDoAtendimento = 'espera' | 'atendimento' | 'proxima'

export interface AtendimentoDoDia {
  id: string
  cliente: { id: string; nome: string; faltasRecentes: number }
  profissional: { id: string; nome: string }
  servico: { id: string; nome: string }
  situacao: SituacaoDoAtendimento
  /** `HH:mm` de início e de fim previsto. */
  inicio: string
  fim: string | null
  esperaMin?: number
  status?: string
}

/** Junta as três listas do dia num só atendimento. Quem está na espera ou em atendimento vale mais que "próxima". */
export function localizarAtendimento(hoje: Hoje, id: string): AtendimentoDoDia | null {
  const proxima = hoje.proximas.find((p) => p.agendamentoId === id)
  const espera = hoje.naEspera.find((e) => e.agendamentoId === id)
  if (espera) {
    return {
      id,
      cliente: { ...espera.cliente, faltasRecentes: proxima?.cliente.faltasRecentes ?? 0 },
      profissional: espera.profissional,
      servico: espera.servico,
      situacao: 'espera',
      inicio: horaDe(espera.horario),
      fim: proxima ? horaDe(somarMinutos(proxima.horario, proxima.duracaoMin)) : null,
      esperaMin: espera.esperaMin,
    }
  }
  const atendimento = hoje.emAtendimento.find((a) => a.agendamentoId === id)
  if (atendimento) {
    return {
      id,
      cliente: { ...atendimento.cliente, faltasRecentes: proxima?.cliente.faltasRecentes ?? 0 },
      profissional: atendimento.profissional,
      servico: atendimento.servico,
      situacao: 'atendimento',
      inicio: horaDoInstante(atendimento.iniciadoEm, hoje.timeZone),
      fim: horaDe(atendimento.previstoFim),
    }
  }
  if (proxima) {
    return {
      id,
      cliente: proxima.cliente,
      profissional: proxima.profissional,
      servico: proxima.servico,
      situacao: 'proxima',
      inicio: horaDe(proxima.horario),
      fim: horaDe(somarMinutos(proxima.horario, proxima.duracaoMin)),
      status: proxima.status,
    }
  }
  return null
}

function faltasTexto(n: number): string {
  return `${n} ${plural(n, 'falta recente', 'faltas recentes')}`
}

export interface DetalheAtendimentoProps {
  hoje: Hoje
  atendimentoId: string | null
  onFechar: () => void
  scope: CommandScope | null
  papel: 'gestor' | 'recepcionista' | 'profissional'
}

/** Desfazer "não veio": `DELETE /api/agenda/no-show` `{ id }` (só gestora, API-CONTRACTS § Agenda e balcão). */
function useDesfazerNaoVeio(scope: CommandScope | null) {
  const queryClient = useQueryClient()
  return React.useCallback(
    async (agendamentoId: string) => {
      try {
        await requestJson('/api/agenda/no-show', decodificarReciboAgenda, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json', 'Idempotency-Key': `desfazer-no-show:${agendamentoId}:${Date.now()}` },
          body: JSON.stringify({ id: agendamentoId }),
        })
        toast('Marcação desfeita.')
      } catch {
        toast('Não foi possível desfazer. Confira a agenda.')
      } finally {
        if (scope) {
          await queryClient.invalidateQueries({ queryKey: qk.inicio.todas(scope.salonId) })
          await queryClient.invalidateQueries({ queryKey: qk.agenda.todas(scope.salonId) })
        }
      }
    },
    [queryClient, scope],
  )
}

/** Painel lateral do atendimento (lab `desk-04`): Chegou, Começar, Não veio e faltas recentes. */
export function DetalheAtendimento({ hoje, atendimentoId, onFechar, scope, papel }: DetalheAtendimentoProps) {
  const item = atendimentoId ? localizarAtendimento(hoje, atendimentoId) : null
  const desfazer = useDesfazerNaoVeio(scope)

  const titulo = item?.cliente.nome ?? 'Atendimento'
  const descricao = item
    ? `${item.inicio}${item.fim ? `–${item.fim}` : ''} · com ${item.profissional.nome}`
    : undefined

  return (
    <SidePanel open={atendimentoId !== null} onOpenChange={(aberto) => !aberto && onFechar()} title={titulo} description={descricao}>
      {!item ? (
        <p className="text-[13.5px] text-ink-2">Este atendimento não está mais na lista de hoje. Ele pode ter sido concluído, cancelado ou remarcado.</p>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3.5">
            <Avatar nome={item.cliente.nome} tamanho={56} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-semibold text-ink">{item.servico.nome}</div>
              <div className="text-[13px] text-ink-2">com {item.profissional.nome}</div>
            </div>
            {item.situacao === 'espera' ? (
              <PillTag tone="info" icon={<ClockIcon aria-hidden="true" />}>Na espera</PillTag>
            ) : item.situacao === 'atendimento' ? (
              <PillTag tone="info">Em atendimento</PillTag>
            ) : null}
          </div>

          {item.situacao === 'proxima' ? (
            <div className="flex">
              <BotaoComando
                acao="chegada"
                agendamentoId={item.id}
                scope={scope}
                rotulo="Chegou"
                icone={<CheckIcon className="size-4" aria-hidden="true" />}
                className="w-full bg-purple text-white hover:bg-purple-d"
                aoConfirmar={() => toast(`${primeiroNome(item.cliente.nome)} chegou · ${primeiroNome(item.profissional.nome)} foi avisada`)}
              />
            </div>
          ) : null}

          {item.situacao === 'espera' ? (
            <div className="flex items-center gap-3 rounded-[22px] bg-tile p-3 shadow-lift ring-1 ring-inset ring-ink/7">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-coral-50 text-coral-d">
                <ClockIcon className="size-[18px]" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <b className="block text-[14px] font-semibold text-ink">
                  {(item.esperaMin ?? 0) < 1 ? 'Chegou agora' : `Chegou há ${item.esperaMin} min`}
                </b>
                <span className="text-[12.5px] text-ink-2">esperando {primeiroNome(item.profissional.nome)}</span>
              </div>
              <BotaoComando
                acao="iniciar"
                agendamentoId={item.id}
                scope={scope}
                rotulo="Começar"
                className="bg-purple text-white hover:bg-purple-d"
                aoConfirmar={() => toast(`${primeiroNome(item.cliente.nome)} em atendimento com ${primeiroNome(item.profissional.nome)}`)}
              />
            </div>
          ) : null}

          {item.situacao === 'atendimento' ? (
            <div className="rounded-[22px] bg-tile p-3 text-[13.5px] text-ink-2 shadow-lift ring-1 ring-inset ring-ink/7">
              Em atendimento{item.fim ? `, previsto até ${item.fim}` : ''}.
            </div>
          ) : null}

          {item.situacao !== 'atendimento' ? (
            <div className="flex">
              <BotaoComando
                acao="no-show"
                agendamentoId={item.id}
                scope={scope}
                rotulo="Não veio"
                icone={<UserXIcon className="size-4" aria-hidden="true" />}
                className="bg-tile-2 text-ink hover:bg-ink/10"
                aoConfirmar={() => {
                  const mensagem = `${primeiroNome(item.cliente.nome)} marcada como não compareceu`
                  if (papel === 'gestor') toastUndo(mensagem, () => void desfazer(item.id))
                  else toast(mensagem)
                }}
              />
            </div>
          ) : null}

          <section aria-labelledby="det-cliente" className="mt-2">
            <h3 id="det-cliente" className="mb-2 text-[17px] font-medium tracking-[-0.015em] text-ink">Cliente</h3>
            <div className="flex items-center gap-3 rounded-tile bg-tile p-3.5 shadow-lift ring-1 ring-inset ring-ink/7">
              <span
                className={`grid size-9 shrink-0 place-items-center rounded-full ${item.cliente.faltasRecentes > 0 ? 'bg-amber-50 text-amber' : 'bg-tile-2 text-ink-2'}`}
              >
                <AlertTriangleIcon className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <b className="block text-[14px] font-semibold text-ink">
                  {item.cliente.faltasRecentes > 0 ? faltasTexto(item.cliente.faltasRecentes) : 'Sem faltas recentes'}
                </b>
                <span className="text-[12.5px] text-ink-2">
                  {item.cliente.faltasRecentes > 0 ? 'Vale confirmar a presença na véspera.' : 'Nenhuma falta recente registrada.'}
                </span>
              </div>
            </div>
          </section>
        </div>
      )}
    </SidePanel>
  )
}
