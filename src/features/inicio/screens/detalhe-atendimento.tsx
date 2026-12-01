'use client'

import * as React from 'react'
import { BotaoComando } from '@/features/agenda'
import Link from 'next/link'
import {
  AlertTriangleIcon,
  BanIcon,
  CalendarSyncIcon,
  CheckIcon,
  ClockIcon,
  Loader2Icon,
  MessageCircleIcon,
  QuoteIcon,
  ReceiptTextIcon,
  UserXIcon,
} from 'lucide-react'
import { toast } from 'sonner'

import { PillTag, SidePanel, formatBRL, toastUndo } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { getClosingRecoveryAppointment } from '@/features/fechamento'
import type { ClosingAppointment } from '@/features/fechamento'
import type { CommandScope } from '@/features/shared/commands/command-intent'
import { cn } from '@/lib/utils'
import { mensagemDeErro, useComandoAgenda, useDesfazerNaoVeio } from '@/features/agenda'
import { Avatar } from '@/components/v3/avatar'
import type { Hoje } from '@/features/agenda'
import { horaDe, horaDoInstante, linkWhatsApp, plural, primeiroNome, somarMinutos } from '@/features/shared/formato'

export type SituacaoDoAtendimento = 'espera' | 'atendimento' | 'proxima'

export interface AtendimentoDoDia {
  id: string
  observacoes?: string | null
  cliente: { id: string; nome: string; faltasRecentes: number; cuidado?: string | null; telefone?: string | null }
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
      observacoes: espera.observacoes ?? proxima?.observacoes ?? null,
      cliente: { ...espera.cliente, faltasRecentes: proxima?.cliente.faltasRecentes ?? 0, telefone: espera.cliente.telefone },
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
      observacoes: atendimento.observacoes ?? proxima?.observacoes ?? null,
      cliente: { ...atendimento.cliente, faltasRecentes: proxima?.cliente.faltasRecentes ?? 0, telefone: atendimento.cliente.telefone },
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
      observacoes: proxima.observacoes ?? null,
      cliente: { ...proxima.cliente, telefone: proxima.cliente.telefone },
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
function BotaoFecharComanda({
  item,
  comanda,
  onCarregou,
  onAbrir,
}: {
  item: AtendimentoDoDia
  comanda: ClosingAppointment | null
  onCarregou?: (comanda: ClosingAppointment) => void
  onAbrir: (comanda: ClosingAppointment) => void
}) {
  const [carregando, setCarregando] = React.useState(false)
  const [erro, setErro] = React.useState<string | null>(null)
  const abrir = async () => {
    if (comanda) {
      onAbrir(comanda)
      return
    }
    setCarregando(true)
    setErro(null)
    try {
      const c = await getClosingRecoveryAppointment(item.id)
      const carregada: ClosingAppointment = {
        id: c.id,
        client: c.client,
        service: c.service,
        serviceId: c.serviceId,
        price: c.price,
        additions: c.additions,
        itens: c.itens,
        clienteId: item.cliente.id,
        time: item.inicio,
        professional: item.profissional,
      }
      onCarregou?.(carregada)
      onAbrir(carregada)
    } catch {
      setErro('Não foi possível abrir a comanda. Tente de novo.')
    } finally {
      setCarregando(false)
    }
  }
  const valorTotal = comanda ? comanda.price : null
  return (
    <div>
      <button
        type="button"
        onClick={() => void abrir()}
        disabled={carregando}
        aria-busy={carregando}
        aria-label="Fechar comanda"
        className={cn(
          'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-action-coral px-5 text-title-sm font-semibold text-white hover:bg-action-coral-h disabled:opacity-60 transition-[transform,background-color] active:scale-[.985] motion-reduce:transition-none',
          focusRing,
        )}
      >
        {carregando ? (
          <Loader2Icon className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
        ) : (
          <ReceiptTextIcon className="size-4" aria-hidden="true" />
        )}
        <span>Fechar comanda{valorTotal !== null && valorTotal > 0 ? ` · ${formatBRL(valorTotal)}` : ''}</span>
      </button>
      {erro ? <p role="alert" className="mt-2 text-label text-red-ink">{erro}</p> : null}
    </div>
  )
}

/** Painel lateral do atendimento (lab `desk-04`): Chegou, Começar, Não veio e faltas recentes. */
export function DetalheAtendimento({ hoje, atendimentoId, onFechar, scope, papel, onFecharComanda }: DetalheAtendimentoProps) {
  const item = atendimentoId ? localizarAtendimento(hoje, atendimentoId) : null
  const desfazer = useDesfazerNaoVeio(scope)
  const [comanda, setComanda] = React.useState<ClosingAppointment | null>(null)
  const [carregandoComanda, setCarregandoComanda] = React.useState<boolean>(Boolean(item?.id))
  const [erroComanda, setErroComanda] = React.useState<string | null>(null)
  const [tentativaComanda, setTentativaComanda] = React.useState(0)
  const [confirmandoCancelamento, setConfirmandoCancelamento] = React.useState(false)
  const cancelamento = useComandoAgenda('cancelar', item?.id ?? '', scope, () => {
    if (!item) return
    setConfirmandoCancelamento(false)
    toast(`Atendimento de ${primeiroNome(item.cliente.nome)} cancelado`)
    onFechar()
  })

  const [comandaAtendimentoId, setComandaAtendimentoId] = React.useState(item?.id)
  if (comandaAtendimentoId !== item?.id) {
    setComandaAtendimentoId(item?.id)
    setComanda(null)
    setCarregandoComanda(Boolean(item?.id))
    setErroComanda(null)
    setConfirmandoCancelamento(false)
  }

  React.useEffect(() => {
    if (!item?.id) return
    let ativo = true
    getClosingRecoveryAppointment(item.id)
      .then((c) => {
        if (ativo) {
          setComanda({
            id: c.id,
            client: c.client,
            service: c.service,
            serviceId: c.serviceId,
            price: c.price,
            additions: c.additions,
            itens: c.itens,
            clienteId: item.cliente.id,
            time: item.inicio,
            professional: item.profissional,
          })
          setCarregandoComanda(false)
          setErroComanda(null)
        }
      })
      .catch(() => {
        if (ativo) {
          setComanda(null)
          setCarregandoComanda(false)
          setErroComanda('Não foi possível carregar o valor da comanda.')
        }
      })
    return () => {
      ativo = false
    }
  }, [item?.id, item?.profissional, tentativaComanda])

  const tentarCarregarComanda = React.useCallback(() => {
    setCarregandoComanda(true)
    setErroComanda(null)
    setTentativaComanda((t) => t + 1)
  }, [])

  const tituloCabecalho = item ? (
    <div className="flex items-center gap-3.5 pr-1">
      <Avatar nome={item.cliente.nome} tamanho={56} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-title-lg font-semibold tracking-[-0.015em] text-ink">{item.cliente.nome}</div>
        <div className="mt-0.5 text-body-sm font-normal text-ink-2">
          {item.inicio}{item.fim ? `–${item.fim}` : ''} · com {item.profissional.nome}
        </div>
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
  ) : (
    'Atendimento'
  )

  const observacaoTexto = item?.observacoes?.trim() || null

  return (
    <SidePanel
      open={atendimentoId !== null}
      onOpenChange={(aberto) => !aberto && onFechar()}
      title={tituloCabecalho}
      footer={
        item && onFecharComanda && papel !== 'profissional' ? (
          <BotaoFecharComanda item={item} comanda={comanda} onCarregou={setComanda} onAbrir={onFecharComanda} />
        ) : undefined
      }
    >
      {!item ? (
        <p className="text-body text-ink-2">Este atendimento não está mais na lista de hoje. Ele pode ter sido concluído, cancelado ou remarcado.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {item.situacao === 'proxima' ? (
            <div className="flex flex-col gap-2">
              <BotaoComando
                acao="chegada"
                agendamentoId={item.id}
                scope={scope}
                rotulo="Chegou"
                icone={<CheckIcon className="size-4" aria-hidden="true" />}
                className="w-full bg-action text-white hover:bg-action-h min-h-11 text-button"
                aoConfirmar={() => toast(`${primeiroNome(item.cliente.nome)} chegou · ${primeiroNome(item.profissional.nome)} foi avisada`)}
              />
            </div>
          ) : null}

          {item.situacao === 'espera' ? (
            <div className="flex items-center gap-3 rounded-[22px] bg-amber-500/10 p-3 shadow-lift ring-1 ring-inset ring-amber-500/20">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-amber-500/20 text-amber-700">
                <ClockIcon className="size-[18px]" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <b className="block text-body-lg font-semibold text-ink">
                  {(item.esperaMin ?? 0) < 1 ? 'Chegou agora' : `Chegou há ${item.esperaMin} min`}
                </b>
                <span className="text-label text-ink-2">esperando {primeiroNome(item.profissional.nome)}</span>
              </div>
              <BotaoComando
                acao="iniciar"
                agendamentoId={item.id}
                scope={scope}
                rotulo="Começar"
                className="bg-action text-white hover:bg-action-h px-5"
                aoConfirmar={() => toast(`${primeiroNome(item.cliente.nome)} em atendimento com ${primeiroNome(item.profissional.nome)}`)}
              />
            </div>
          ) : null}

          {item.situacao === 'atendimento' ? (
            <div className="rounded-[22px] bg-tile p-3 text-body text-ink-2 shadow-lift ring-1 ring-inset ring-ink/7">
              Em atendimento{item.fim ? `, previsto até ${item.fim}` : ''}.
            </div>
          ) : null}

          {/* Ações rápidas (WhatsApp, Reagendar, Não veio, Cancelar) */}
          <div className="flex items-center gap-5 py-2">
            <a
              href={linkWhatsApp(item.cliente.telefone) ?? '#'}
              onClick={(e) => {
                if (!linkWhatsApp(item.cliente.telefone)) {
                  e.preventDefault()
                  toast(`WhatsApp de ${primeiroNome(item.cliente.nome)}: ${item.cliente.telefone ? 'o telefone cadastrado não é válido' : 'sem telefone cadastrado'}`)
                }
              }}
              target="_blank"
              rel="noreferrer"
              className={cn('flex flex-col items-center gap-1.5 text-center group rounded-xl', focusRing)}
            >
              <span className="grid size-11 place-items-center rounded-full bg-tile/90 shadow-soft ring-1 ring-inset ring-ink/7 text-ink group-hover:bg-ink/6 transition-colors">
                <MessageCircleIcon className="size-5" aria-hidden="true" />
              </span>
              <span className="text-caption font-medium text-ink-2">WhatsApp</span>
            </a>

            <Link
              href="/agenda"
              className={cn('flex flex-col items-center gap-1.5 text-center group rounded-xl', focusRing)}
            >
              <span className="grid size-11 place-items-center rounded-full bg-tile/90 shadow-soft ring-1 ring-inset ring-ink/7 text-ink group-hover:bg-ink/6 transition-colors">
                <CalendarSyncIcon className="size-5" aria-hidden="true" />
              </span>
              <span className="text-caption font-medium text-ink-2">Reagendar</span>
            </Link>

            {item.situacao !== 'atendimento' ? (
              <BotaoComando
                acao="no-show"
                agendamentoId={item.id}
                scope={scope}
                rotulo={<span className="text-caption font-medium text-ink-2">Não veio</span>}
                icone={
                  <span className="grid size-11 place-items-center rounded-full bg-tile/90 shadow-soft ring-1 ring-inset ring-ink/7 text-ink group-hover:bg-ink/6 transition-colors">
                    <UserXIcon className="size-5" aria-hidden="true" />
                  </span>
                }
                className="flex flex-col items-center gap-1.5 p-0 bg-transparent hover:bg-transparent shadow-none border-none min-h-0 text-ink"
                aoConfirmar={() => {
                  const mensagem = `${primeiroNome(item.cliente.nome)} marcada como não compareceu`
                  if (papel === 'gestor') toastUndo(mensagem, () => void desfazer(item.id))
                  else toast(mensagem)
                }}
              />
            ) : null}

            <button
              type="button"
              onClick={() => setConfirmandoCancelamento(true)}
              className={cn('flex flex-col items-center gap-1.5 text-center group rounded-xl', focusRing)}
            >
              <span className="grid size-11 place-items-center rounded-full bg-tile/90 shadow-soft ring-1 ring-inset ring-ink/7 text-coral-ink group-hover:bg-coral-50 transition-colors">
                <BanIcon className="size-5" aria-hidden="true" />
              </span>
              <span className="text-caption font-medium text-coral-ink">Cancelar</span>
            </button>
          </div>

          {confirmandoCancelamento ? (
            <div className="flex flex-col gap-2.5 rounded-tile bg-tile p-3.5 shadow-lift ring-1 ring-inset ring-red/25">
              <div>
                <b className="block text-body-lg font-semibold text-ink">
                  Cancelar o atendimento de {primeiroNome(item.cliente.nome)}?
                </b>
                <p className="mt-0.5 text-label text-ink-2">
                  O horário das {item.inicio} ficará livre para outra cliente.
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  disabled={cancelamento.ocupado || !scope}
                  aria-busy={cancelamento.controlador.status === 'sending'}
                  onClick={() =>
                    void (cancelamento.incerto ? cancelamento.controlador.retry() : cancelamento.executar())
                  }
                  className={cn(
                    'inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full bg-red px-4 text-body-sm font-semibold text-white hover:bg-red/90 disabled:opacity-60',
                    focusRing,
                  )}
                >
                  {cancelamento.controlador.status === 'sending' ? (
                    <Loader2Icon className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  ) : null}
                  {cancelamento.incerto ? 'Tentar de novo' : 'Confirmar cancelamento'}
                </button>
                {cancelamento.recusado || (cancelamento.incerto && cancelamento.controlador.error) ? (
                  <span role="alert" className="text-caption text-red-ink">
                    {mensagemDeErro(cancelamento.recusado ?? cancelamento.controlador.error)}
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={() => setConfirmandoCancelamento(false)}
                  className={cn('min-h-11 w-full rounded-full bg-tile-2 px-4 text-body-sm font-semibold text-ink', focusRing)}
                >
                  Voltar
                </button>
              </div>
            </div>
          ) : null}

          {/* Seção Comanda */}
          <section aria-labelledby="det-comanda">
            <h3 id="det-comanda" className="mb-2 text-[16px] font-semibold tracking-[-0.015em] text-ink">Comanda</h3>
            <div className="rounded-tile bg-tile shadow-lift ring-1 ring-inset ring-ink/7 p-3.5 divide-y divide-hair">
              {comanda ? (
                <>
                  {comanda.itens && comanda.itens.length > 0 ? (
                    comanda.itens.map((it) => (
                      <div key={it.id} className="flex items-center justify-between py-2.5 first:pt-0">
                        <span className="text-body-lg font-medium text-ink">{it.nome}</span>
                        <span className="text-body-lg font-semibold text-ink tabular-nums">{formatBRL(it.valor)}</span>
                      </div>
                    ))
                  ) : (
                    <>
                      <div className="flex items-center justify-between pb-2.5">
                        <span className="text-body-lg font-medium text-ink">{item.servico.nome}</span>
                        <span className="text-body-lg font-semibold text-ink tabular-nums">{formatBRL(comanda.price)}</span>
                      </div>
                      {comanda.additions?.map((ad, idx) => (
                        <div key={idx} className="flex items-center justify-between py-2.5">
                          <span className="text-body-lg font-medium text-ink">{ad}</span>
                        </div>
                      ))}
                    </>
                  )}
                  <div className="flex items-center justify-between pt-2.5">
                    <span className="text-body-lg font-bold text-ink">Total</span>
                    <span className="text-title-sm font-bold text-ink tabular-nums">{formatBRL(comanda.price)}</span>
                  </div>
                </>
              ) : carregandoComanda ? (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-body-lg font-medium text-ink">{item.servico.nome}</span>
                  <span role="status" aria-busy="true" className="inline-flex items-center gap-1.5 text-label text-ink-2">
                    <Loader2Icon className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    Carregando comanda…
                  </span>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-body-lg font-medium text-ink">{item.servico.nome}</span>
                  </div>
                  <div role="alert" className="flex flex-wrap items-center justify-between gap-2 pt-2.5 text-label text-red-ink">
                    <span>{erroComanda ?? 'Não foi possível carregar o valor da comanda.'}</span>
                    <button
                      type="button"
                      onClick={tentarCarregarComanda}
                      className={cn('min-h-9 rounded-full bg-tile-2 px-3.5 text-label font-semibold text-ink', focusRing)}
                    >
                      Tentar de novo
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Seção Observação */}
          {observacaoTexto ? (
            <section aria-labelledby="det-obs">
              <h3 id="det-obs" className="mb-2 text-[16px] font-semibold tracking-[-0.015em] text-ink">Observação</h3>
              <div className="flex items-start gap-3 rounded-tile bg-tile p-3.5 shadow-lift ring-1 ring-inset ring-ink/7">
                <QuoteIcon className="size-4 shrink-0 text-ink-3 mt-0.5" aria-hidden="true" />
                <span className="text-body-sm text-ink-2 leading-relaxed">{observacaoTexto}</span>
              </div>
            </section>
          ) : null}

          {/* Seção Cliente */}
          <section aria-labelledby="det-cliente">
            <h3 id="det-cliente" className="mb-2 text-[16px] font-semibold tracking-[-0.015em] text-ink">Cliente</h3>
            <div className="flex items-center gap-3 rounded-tile bg-tile p-3.5 shadow-lift ring-1 ring-inset ring-ink/7">
              <span
                className={`grid size-9 shrink-0 place-items-center rounded-full ${item.cliente.faltasRecentes > 0 ? 'bg-amber-50 text-amber-ink' : 'bg-tile-2 text-ink-2'}`}
              >
                <AlertTriangleIcon className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <b className="block text-body-lg font-semibold text-ink">
                  {item.cliente.faltasRecentes > 0 ? faltasTexto(item.cliente.faltasRecentes) : 'Sem faltas recentes'}
                </b>
                <span className="text-label text-ink-2">
                  {item.cliente.faltasRecentes > 0 ? 'Vale confirmar a presença na véspera.' : 'Nenhuma falta recente registrada.'}
                </span>
              </div>
            </div>
            {item.cliente.cuidado ? (
              <div className="mt-2.5 flex items-center gap-3 rounded-tile bg-tile p-3.5 shadow-lift ring-1 ring-inset ring-ink/7">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-50 text-amber-ink">
                  <AlertTriangleIcon className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <b className="block text-body-lg font-semibold text-ink">Cuidado</b>
                  <span className="text-label text-ink-2">{item.cliente.cuidado}</span>
                </div>
              </div>
            ) : null}
          </section>
        </div>
      )}
    </SidePanel>
  )
}
