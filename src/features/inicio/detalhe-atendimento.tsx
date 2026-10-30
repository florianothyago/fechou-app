'use client'

import * as React from 'react'
import { AlertTriangleIcon, CheckIcon, ClockIcon, Loader2Icon, ReceiptTextIcon, UserXIcon } from 'lucide-react'
import { toast } from 'sonner'

import { PillTag, SidePanel, toastUndo } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { getClosingRecoveryAppointment } from '@/features/closing/closing-client'
import type { ClosingAppointment } from '@/features/closing/closing-contract'
import type { CommandScope } from '@/features/shared/commands/command-intent'
import { cn } from '@/lib/utils'
import { BotaoComando, useDesfazerNaoVeio } from './comandos-agenda'
import { Avatar } from './avatar'
import type { Hoje } from './hoje-contract'
import { horaDe, horaDoInstante, plural, primeiroNome, somarMinutos } from './hoje-model'

export type SituacaoDoAtendimento = 'espera' | 'atendimento' | 'proxima'

export interface AtendimentoDoDia {
  id: string
  cliente: { id: string; nome: string; faltasRecentes: number; cuidado?: string | null }
  profissional: { id: string; nome: string }
  servico: { id: string; nome: string }
  situacao: SituacaoDoAtendimento
  /** `HH:mm` de início e de fim previsto. */
  inicio: string
  fim: string | null
  esperaMin?: number
  status?: string
  /** Só para quem ainda não chegou (FID-02). */
  confirmacao?: 'pendente' | 'confirmada'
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
      confirmacao: proxima.confirmacao,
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
  /** Abre o fechamento (lab `desk-05`) com a comanda lida do servidor. */
  onFecharComanda?: (comanda: ClosingAppointment) => void
}

/** Busca a comanda (itens e valor de tabela) no servidor antes de abrir o fechamento. */
function BotaoFecharComanda({ item, onAbrir }: { item: AtendimentoDoDia; onAbrir: (comanda: ClosingAppointment) => void }) {
  const [carregando, setCarregando] = React.useState(false)
  const [erro, setErro] = React.useState<string | null>(null)
  const abrir = async () => {
    setCarregando(true)
    setErro(null)
    try {
      const comanda = await getClosingRecoveryAppointment(item.id)
      onAbrir({
        id: comanda.id, client: comanda.client, service: comanda.service, serviceId: comanda.serviceId,
        price: comanda.price, additions: comanda.additions, professional: item.profissional,
      })
    } catch {
      setErro('Não foi possível abrir a comanda. Tente de novo.')
    } finally {
      setCarregando(false)
    }
  }
  return (
    <div>
      <button
        type="button"
        onClick={() => void abrir()}
        disabled={carregando}
        aria-busy={carregando}
        className={cn('inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-action-coral px-5 text-[15px] font-semibold text-white hover:bg-action-coral-h disabled:opacity-60', focusRing)}
      >
        {carregando ? <Loader2Icon className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <ReceiptTextIcon className="size-4" aria-hidden="true" />}
        Fechar comanda
      </button>
      {erro ? <p role="alert" className="mt-2 text-[12.5px] text-red">{erro}</p> : null}
    </div>
  )
}

/** Painel lateral do atendimento (lab `desk-04`): Chegou, Começar, Não veio e faltas recentes. */
export function DetalheAtendimento({ hoje, atendimentoId, onFechar, scope, papel, onFecharComanda }: DetalheAtendimentoProps) {
  const item = atendimentoId ? localizarAtendimento(hoje, atendimentoId) : null
  const desfazer = useDesfazerNaoVeio(scope)

  const titulo = item?.cliente.nome ?? 'Atendimento'
  const descricao = item
    ? `${item.inicio}${item.fim ? `–${item.fim}` : ''} · com ${item.profissional.nome}`
    : undefined

  return (
    <SidePanel
      open={atendimentoId !== null}
      onOpenChange={(aberto) => !aberto && onFechar()}
      title={titulo}
      description={descricao}
      footer={item && onFecharComanda && papel !== 'profissional' ? <BotaoFecharComanda item={item} onAbrir={onFecharComanda} /> : undefined}
    >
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
            ) : item.confirmacao === 'confirmada' ? (
              <PillTag tone="info" icon={<CheckIcon aria-hidden="true" />}>Confirmado</PillTag>
            ) : item.confirmacao === 'pendente' ? (
              <PillTag>Não confirmou</PillTag>
            ) : null}
          </div>

          {item.situacao === 'proxima' ? (
            <div className="flex flex-col gap-2">
              {item.confirmacao === 'pendente' && papel !== 'profissional' ? (
                <BotaoComando
                  acao="confirmar"
                  agendamentoId={item.id}
                  scope={scope}
                  rotulo="Confirmou"
                  rotuloAcessivel={`${item.cliente.nome} confirmou`}
                  icone={<CheckIcon className="size-4" aria-hidden="true" />}
                  className="w-full bg-tile-2 text-ink hover:bg-ink/10"
                  aoConfirmar={() => toast(`${primeiroNome(item.cliente.nome)} confirmou`)}
                />
              ) : null}
              <BotaoComando
                acao="chegada"
                agendamentoId={item.id}
                scope={scope}
                rotulo="Chegou"
                icone={<CheckIcon className="size-4" aria-hidden="true" />}
                className="w-full bg-action text-white hover:bg-action-h"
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
                className="bg-action text-white hover:bg-action-h"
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
            {item.cliente.cuidado ? (
              <div className="mt-2.5 flex items-center gap-3 rounded-tile bg-tile p-3.5 shadow-lift ring-1 ring-inset ring-ink/7">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-50 text-amber">
                  <AlertTriangleIcon className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <b className="block text-[14px] font-semibold text-ink">Cuidado</b>
                  <span className="text-[12.5px] text-ink-2">{item.cliente.cuidado}</span>
                </div>
              </div>
            ) : null}
          </section>
        </div>
      )}
    </SidePanel>
  )
}
