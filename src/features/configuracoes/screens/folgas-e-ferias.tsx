'use client'

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckIcon, MessageCircleIcon } from 'lucide-react'
import { toast } from 'sonner'

import { ReadStateView, Segmented, SidePanel } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/components/v3/avatar'
import { linkWhatsApp } from '@/features/shared/formato'
import { STALE_TIME_CADASTRO_MS, qk, toReadState } from '@/features/shared/query'
import { cn } from '@/lib/utils'
import { instantToCivilDateTime, toIanaTimeZone, toInstant } from '@/shared/civil-time'
import {
  avisarAusencia,
  carregarAusencias,
  ConfigApiError,
  criarAusencia,
  removerAusencia,
  type ConfigAusencia,
  type ConfigAusenciaCriada,
  type ConfigProfissional,
} from '../api/configuracoes-client'
import { useSalaoId, useSecao } from '../hooks/use-configuracoes'
import { Cartao, campoClasses } from '../components/pecas'

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'] as const
const SEMANA_CURTA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'] as const

function partes(data: string) {
  const [ano, mes, dia] = data.split('-').map(Number)
  return { ano, mes, dia, semana: new Date(Date.UTC(ano, mes - 1, dia, 12)).getUTCDay() }
}

/** `sáb, 7 de novembro`; `15 a 22 de dezembro`; `28 de novembro a 3 de dezembro` (datas civis, sem fuso). */
export function periodoTexto(inicio: string, fim: string): string {
  const a = partes(inicio)
  const b = partes(fim)
  if (inicio === fim) return `${SEMANA_CURTA[a.semana]}, ${a.dia} de ${MESES[a.mes - 1]}`
  if (a.ano === b.ano && a.mes === b.mes) return `${a.dia} a ${b.dia} de ${MESES[b.mes - 1]}`
  return `${a.dia} de ${MESES[a.mes - 1]} a ${b.dia} de ${MESES[b.mes - 1]}`
}

/** `9 clientes avisadas para remarcar`, `3 clientes marcadas · 1 avisada`, `nenhuma cliente marcada`. */
export function situacaoDasClientes(item: Pick<ConfigAusencia, 'clientesAfetadas' | 'avisadas'>): string {
  const { clientesAfetadas: total, avisadas } = item
  if (total === 0) return 'nenhuma cliente marcada'
  const clientes = total === 1 ? '1 cliente' : `${total} clientes`
  if (avisadas >= total) return `${clientes} ${total === 1 ? 'avisada' : 'avisadas'} para remarcar`
  return `${clientes} ${total === 1 ? 'marcada' : 'marcadas'} · ${avisadas} ${avisadas === 1 ? 'avisada' : 'avisadas'}`
}

const TIPO = { folga: 'Folga', ferias: 'Férias' } as const

/** Hoje no fuso do salão (sem fuso, a convenção legada: UTC). */
function hojeNoSalao(timeZone: string | null): string {
  return instantToCivilDateTime(toInstant(new Date()), toIanaTimeZone(timeZone ?? 'UTC')).slice(0, 10)
}

function mensagemDeErro(erro: unknown): string {
  if (erro instanceof ConfigApiError && erro.detalhe) return erro.detalhe
  return 'Não foi possível salvar. Tente de novo.'
}

type Painel = { tipo: 'novo' } | { tipo: 'avisar'; criada: ConfigAusenciaCriada } | { tipo: 'editar'; item: ConfigAusencia } | null

/**
 * Folgas e férias por data (lab `desk-42`, FID-02): quem fica fora e quantas clientes já marcadas foram avisadas.
 * Ao criar, o servidor devolve as clientes afetadas uma vez; a gestora avisa cada uma por WhatsApp de 1 clique
 * (sem envio automático até M7) e o aviso fica registrado. Não há edição no servidor: "Editar" permite remover.
 */
export function FolgasEFerias({ equipe }: { equipe: readonly ConfigProfissional[] }) {
  const salaoId = useSalaoId()
  const salao = useSecao('salao')
  const fuso = salao.consulta.data?.timeZone ?? null
  const desde = hojeNoSalao(fuso)
  const chave = qk.configuracoes.ausencias(salaoId, desde)
  const consulta = useQuery({
    queryKey: chave,
    queryFn: ({ signal }) => carregarAusencias(desde, signal),
    enabled: salaoId !== '' && salao.consulta.isSuccess,
    staleTime: STALE_TIME_CADASTRO_MS,
  })
  const [painel, setPainel] = React.useState<Painel>(null)
  const queryClient = useQueryClient()
  const atualizar = React.useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: chave })
    void queryClient.invalidateQueries({ queryKey: qk.configuracoes.historico(salaoId) })
  }, [queryClient, chave, salaoId])

  return (
    <Cartao titulo="Folgas e férias" className="mt-3">
      <ReadStateView state={toReadState(consulta)} onRetry={() => void consulta.refetch()} rows={2}>
        {(lista) => (
          <ul>
            {lista.length === 0 ? <li className="py-2 text-body-sm text-ink-2">Nenhuma folga ou férias marcada daqui pra frente.</li> : null}
            {lista.map((item) => (
              <li key={item.id} className="flex items-center gap-3 border-b border-hair py-2.5">
                <Avatar nome={item.profissional.nome} tamanho={32} />
                <div className="min-w-0 flex-1">
                  <b className="block text-body-lg font-semibold text-ink">
                    {item.profissional.nome.split(' ')[0]} · {TIPO[item.tipo]}
                  </b>
                  <span className="block text-meta text-ink-2">
                    {periodoTexto(item.inicio, item.fim)} · {situacaoDasClientes(item)}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label={`Editar ${TIPO[item.tipo].toLowerCase()} de ${item.profissional.nome}`}
                  onClick={() => setPainel({ tipo: 'editar', item })}
                  className={cn('min-h-10 rounded-full bg-tile-2 px-4 text-body-sm font-semibold text-ink hover:bg-ink/10', focusRing)}
                >
                  Editar
                </button>
              </li>
            ))}
          </ul>
        )}
      </ReadStateView>
      <button
        type="button"
        onClick={() => setPainel({ tipo: 'novo' })}
        className={cn('mt-2 min-h-10 rounded-full px-1 text-body-sm font-semibold text-purple-ink', focusRing)}
      >
        + Adicionar folga ou férias
      </button>

      <SidePanel
        open={painel !== null}
        onOpenChange={(aberto) => !aberto && setPainel(null)}
        title={painel?.tipo === 'novo' ? 'Nova folga ou férias' : painel?.tipo === 'avisar' ? 'Avisar clientes' : painel ? `${TIPO[painel.item.tipo]} de ${painel.item.profissional.nome.split(' ')[0]}` : ''}
      >
        {painel?.tipo === 'novo' ? (
          <NovaAusenciaForm
            equipe={equipe}
            hoje={desde}
            onCriada={(criada) => {
              atualizar()
              toast(`${TIPO[criada.tipo]} da ${criada.profissional.nome.split(' ')[0]} salva`)
              setPainel(criada.afetados.length ? { tipo: 'avisar', criada } : null)
            }}
          />
        ) : painel?.tipo === 'avisar' ? (
          <AvisarClientes criada={painel.criada} onAvisou={atualizar} onConcluir={() => setPainel(null)} />
        ) : painel?.tipo === 'editar' ? (
          <EditarAusencia
            item={painel.item}
            onRemovida={() => {
              atualizar()
              toast(`${TIPO[painel.item.tipo]} da ${painel.item.profissional.nome.split(' ')[0]} removida`)
              setPainel(null)
            }}
          />
        ) : null}
      </SidePanel>
    </Cartao>
  )
}

function NovaAusenciaForm({ equipe, hoje, onCriada }: { equipe: readonly ConfigProfissional[]; hoje: string; onCriada: (c: ConfigAusenciaCriada) => void }) {
  const [profissionalId, setProfissionalId] = React.useState(equipe[0]?.id ?? '')
  const [tipo, setTipo] = React.useState<ConfigAusencia['tipo']>('folga')
  const [inicio, setInicio] = React.useState(hoje)
  const [fim, setFim] = React.useState(hoje)
  const fimEfetivo = tipo === 'folga' ? inicio : fim
  const valido = profissionalId !== '' && inicio >= hoje && fimEfetivo >= inicio
  const criar = useMutation({
    mutationFn: () => criarAusencia({ profissionalId, tipo, inicio, fim: fimEfetivo }),
    onSuccess: onCriada,
  })

  return (
    <form
      className="flex flex-col gap-3.5"
      onSubmit={(e) => {
        e.preventDefault()
        if (valido && !criar.isPending) criar.mutate()
      }}
    >
      <label className="flex flex-col gap-1 text-label text-ink-2">
        Profissional
        <select value={profissionalId} onChange={(e) => setProfissionalId(e.target.value)} className={cn(campoClasses, 'w-full')}>
          {equipe.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>
      </label>
      <Segmented
        label="Tipo"
        options={[
          { id: 'folga', label: 'Folga' },
          { id: 'ferias', label: 'Férias' },
        ]}
        value={tipo}
        onChange={setTipo}
      />
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1 text-label text-ink-2">
          {tipo === 'folga' ? 'Dia' : 'De'}
          <input type="date" min={hoje} value={inicio} onChange={(e) => setInicio(e.target.value)} className={cn(campoClasses, 'w-full')} />
        </label>
        {tipo === 'ferias' ? (
          <label className="flex flex-col gap-1 text-label text-ink-2">
            Até
            <input type="date" min={inicio} value={fim} onChange={(e) => setFim(e.target.value)} className={cn(campoClasses, 'w-full')} />
          </label>
        ) : null}
      </div>
      <p className="text-meta text-ink-3">Nesse período a agenda online não oferece horário com ela. Quem já tem horário marcado aparece em seguida para você avisar.</p>
      {criar.isError ? (
        <p role="alert" className="text-label text-red-ink">
          {mensagemDeErro(criar.error)}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={!valido || criar.isPending}
        className={cn('min-h-11 rounded-full bg-action px-5 text-body-lg font-semibold text-white hover:bg-action-h disabled:opacity-50', focusRing)}
      >
        {criar.isPending ? 'Salvando…' : 'Salvar'}
      </button>
    </form>
  )
}

function AvisarClientes({ criada, onAvisou, onConcluir }: { criada: ConfigAusenciaCriada; onAvisou: () => void; onConcluir: () => void }) {
  const [avisados, setAvisados] = React.useState<ReadonlySet<string>>(new Set())
  const avisar = useMutation({
    mutationFn: (agendamentoId: string) => avisarAusencia(criada.id, agendamentoId),
    onSuccess: (_r, agendamentoId) => {
      setAvisados((atual) => new Set(atual).add(agendamentoId))
      onAvisou()
    },
    onError: () => toast('Não foi possível registrar o aviso. Tente de novo.'),
  })
  const primeiro = criada.profissional.nome.split(' ')[0]

  return (
    <div className="flex flex-col gap-3">
      <p className="text-body-sm text-ink-2">
        {criada.afetados.length === 1 ? '1 cliente tem' : `${criada.afetados.length} clientes têm`} horário com a {primeiro} em{' '}
        {periodoTexto(criada.inicio, criada.fim)}. Avise cada uma para remarcar.
      </p>
      <ul className="rounded-tile bg-tile shadow-lift ring-1 ring-inset ring-ink/7">
        {criada.afetados.map((a) => {
          const feito = avisados.has(a.agendamentoId)
          const quando = `${periodoTexto(a.dataHora.slice(0, 10), a.dataHora.slice(0, 10))} às ${a.dataHora.slice(11, 16)}`
          const link = linkWhatsApp(
            a.telefone,
            `Oi, ${a.clienteNome.split(' ')[0]}! A ${primeiro} não vai atender ${quando}. Podemos remarcar seu horário?`,
          )
          return (
            <li key={a.agendamentoId} className="flex items-center gap-3 border-t border-hair px-3.5 py-3 first:border-t-0">
              <div className="min-w-0 flex-1">
                <b className="block truncate text-body-lg font-semibold text-ink">{a.clienteNome}</b>
                <span className="text-meta text-ink-2">{quando}</span>
              </div>
              {feito ? (
                <span className="inline-flex items-center gap-1 text-label font-semibold text-green-ink">
                  <CheckIcon className="size-3.5" aria-hidden="true" />
                  Avisada
                </span>
              ) : (
                <a
                  href={link ?? undefined}
                  target="_blank"
                  rel="noreferrer"
                  aria-disabled={avisar.isPending}
                  aria-label={`Avisar ${a.clienteNome} no WhatsApp`}
                  onClick={(e) => {
                    if (!link) e.preventDefault()
                    if (!avisar.isPending) avisar.mutate(a.agendamentoId)
                  }}
                  className={cn('inline-flex min-h-10 items-center gap-1.5 rounded-full bg-action px-4 text-body-sm font-semibold text-white hover:bg-action-h', focusRing)}
                >
                  <MessageCircleIcon className="size-3.5" aria-hidden="true" />
                  {link ? 'Avisar' : 'Marcar avisada'}
                </a>
              )}
            </li>
          )
        })}
      </ul>
      <button
        type="button"
        onClick={onConcluir}
        className={cn('min-h-11 rounded-full bg-tile-2 px-5 text-body-lg font-semibold text-ink hover:bg-ink/10', focusRing)}
      >
        Concluir
      </button>
    </div>
  )
}

function EditarAusencia({ item, onRemovida }: { item: ConfigAusencia; onRemovida: () => void }) {
  const remover = useMutation({ mutationFn: () => removerAusencia(item.id), onSuccess: onRemovida })
  return (
    <div className="flex flex-col gap-3">
      <p className="text-body text-ink">
        {periodoTexto(item.inicio, item.fim)} · {situacaoDasClientes(item)}
      </p>
      <p className="text-meta text-ink-3">Para mudar as datas, remova e adicione de novo. Remover volta a oferecer horários dela na agenda online.</p>
      {remover.isError ? (
        <p role="alert" className="text-label text-red-ink">
          {mensagemDeErro(remover.error)}
        </p>
      ) : null}
      <button
        type="button"
        disabled={remover.isPending}
        onClick={() => remover.mutate()}
        className={cn('min-h-11 rounded-full bg-tile-2 px-5 text-body-lg font-semibold text-red-ink hover:bg-ink/10 disabled:opacity-50', focusRing)}
      >
        {remover.isPending ? 'Removendo…' : `Remover ${TIPO[item.tipo].toLowerCase()}`}
      </button>
    </div>
  )
}
