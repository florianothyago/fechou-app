'use client'

import * as React from 'react'
import { BanIcon, CheckCheckIcon, CheckIcon, ClockIcon, ScissorsIcon, SearchIcon, UserXIcon } from 'lucide-react'

import { PillTag, ReadStateView, Segmented, type PillTone } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import type { DiaDaProfissional } from '@/features/agenda/agenda-contract'
import { situacaoDe } from '@/features/agenda/agenda-model'
import { useIntervaloDaProfissional } from '@/features/agenda/use-agenda-dados'
import { Avatar } from '@/features/inicio/avatar'
import { somarDias } from '@/features/inicio/hoje-model'
import type { ShellMe } from '@/features/shell/shell-session'
import { cn } from '@/lib/utils'
import { TelaDaProfissional } from './ganhos-profissional'
import { agruparPorDia, dataCivilDeBr, tituloDoDia } from './ganhos-model'
import { ReciboDoAtendimento, ReciboFolha } from './recibo-folha'

type Filtro = 'todos' | 'fechados' | 'faltas'
type Item = DiaDaProfissional['agendamentos'][number] & { dataCivil: string }

const FILTROS = [
  { id: 'todos', label: 'Todos' },
  { id: 'fechados', label: 'Fechados' },
  { id: 'faltas', label: 'Faltas' },
] as const

/** Quantos dias para trás o Histórico consulta (inclui hoje). */
export const DIAS_DO_HISTORICO = 30

const ETIQUETA: Record<string, { tom: PillTone; icone: React.ReactNode; texto: string }> = {
  agendado: { tom: 'neutral', icone: <ClockIcon aria-hidden="true" />, texto: 'Agendado' },
  confirmado: { tom: 'info', icone: <CheckIcon aria-hidden="true" />, texto: 'Confirmado' },
  em_atendimento: { tom: 'info', icone: <ScissorsIcon aria-hidden="true" />, texto: 'Atendendo' },
  finalizado: { tom: 'ok', icone: <CheckCheckIcon aria-hidden="true" />, texto: 'Fechado' },
  cancelado: { tom: 'bad', icone: <BanIcon aria-hidden="true" />, texto: 'Cancelado' },
  nao_compareceu: { tom: 'warn', icone: <UserXIcon aria-hidden="true" />, texto: 'Não veio' },
  unsure: { tom: 'warn', icone: <ClockIcon aria-hidden="true" />, texto: 'Sem confirmação' },
  sem_confirmacao: { tom: 'warn', icone: <ClockIcon aria-hidden="true" />, texto: 'Sem confirmação' },
}

function etiquetaDe(status: string) {
  if (status === 'confirmado') return ETIQUETA.confirmado
  if (status === 'unsure' || status === 'sem_confirmacao') return ETIQUETA.unsure
  const s = situacaoDe(status)
  return ETIQUETA[s] ?? ETIQUETA.agendado
}

function passaNoFiltro(item: Item, filtro: Filtro, busca: string): boolean {
  const s = situacaoDe(item.status)
  if (s === 'bloqueado') return false
  if (filtro === 'fechados' && s !== 'finalizado') return false
  if (filtro === 'faltas' && s !== 'cancelado' && s !== 'nao_compareceu') return false
  if (!busca) return true
  const alvo = `${item.cliente} ${item.servico} ${item.adicionais.map((a) => a.nome).join(' ')}`.toLocaleLowerCase('pt-BR')
  return alvo.includes(busca)
}

function Linha({ item, onAbrir }: { item: Item; onAbrir: (() => void) | null }) {
  const e = etiquetaDe(item.status)
  const servico = [item.servico, ...item.adicionais.map((a) => a.nome)].join(' + ')
  const conteudo = (
    <>
      <Avatar nome={item.cliente} tamanho={38} />
      <span className="min-w-0 flex-1">
        <b className="block truncate text-[14.5px] font-semibold text-ink">{item.cliente}</b>
        <span className="block truncate text-[12.5px] text-ink-2">
          {item.horario} · {servico}
        </span>
      </span>
      <PillTag tone={e.tom} icon={e.icone} className="shrink-0">
        {e.texto}
      </PillTag>
    </>
  )
  return (
    <li className="border-t border-hair first:border-t-0">
      {onAbrir ? (
        <button type="button" onClick={onAbrir} aria-label={`Abrir recibo de ${item.cliente}, ${item.horario}`} className={cn('flex w-full items-center gap-3 px-4 py-3 text-left', focusRing)}>
          {conteudo}
        </button>
      ) : (
        <div className="flex items-center gap-3 px-4 py-3">{conteudo}</div>
      )}
    </li>
  )
}

function Lista({ dia, me, hoje, filtro, busca }: { dia: DiaDaProfissional; me: ShellMe; hoje: string; filtro: Filtro; busca: string }) {
  const [aberto, setAberto] = React.useState<Item | null>(null)
  const [folhaAberta, setFolhaAberta] = React.useState(false)
  const termo = busca.trim().toLocaleLowerCase('pt-BR')
  const itens: Item[] = dia.agendamentos
    .map((a) => ({ ...a, dataCivil: dataCivilDeBr(a.data) }))
    .filter((a) => passaNoFiltro(a, filtro, termo))
    .sort((a, b) => b.dataCivil.localeCompare(a.dataCivil) || a.horario.localeCompare(b.horario))
  const dias = agruparPorDia(itens, (i) => i.dataCivil)

  if (dias.length === 0) {
    return (
      <p className="rounded-tile bg-tile/90 p-4 text-[13.5px] text-ink-2 shadow-lift ring-1 ring-inset ring-ink/7">
        {termo ? 'Nenhum atendimento encontrado para essa busca.' : `Nenhum atendimento nos últimos ${DIAS_DO_HISTORICO} dias.`}
      </p>
    )
  }
  return (
    <>
      {dias.map((d) => (
        <section key={d.data} aria-label={tituloDoDia(d.data, hoje)} className="mb-4">
          <h2 className="mx-0.5 mb-2 text-[12.5px] font-semibold text-ink-2">{tituloDoDia(d.data, hoje)}</h2>
          <ul className="overflow-hidden rounded-tile bg-tile/90 shadow-lift ring-1 ring-inset ring-ink/7">
            {d.itens.map((item) => (
              <Linha
                key={item.id}
                item={item}
                onAbrir={
                  situacaoDe(item.status) === 'finalizado'
                    ? () => {
                        setAberto(item)
                        setFolhaAberta(true)
                      }
                    : null
                }
              />
            ))}
          </ul>
        </section>
      ))}
      <ReciboFolha open={folhaAberta} onOpenChange={setFolhaAberta}>
        {aberto ? <ReciboDoAtendimento salaoId={me.salonId} agendamentoId={aberto.id} data={aberto.dataCivil} hoje={hoje} /> : null}
      </ReciboFolha>
    </>
  )
}

function HistoricoDaProfissional({ me, hoje }: { me: ShellMe; hoje: string }) {
  const [filtro, setFiltro] = React.useState<Filtro>('todos')
  const [busca, setBusca] = React.useState('')
  const { consulta, estado } = useIntervaloDaProfissional(me.salonId, somarDias(hoje, -(DIAS_DO_HISTORICO - 1)), hoje)
  return (
    <>
      <header className="pt-1 pb-4">
        <h1 className="text-[30px] font-semibold tracking-[-0.03em] text-ink">Histórico</h1>
        <p className="mt-0.5 text-[13.5px] text-ink-2">Seus atendimentos e recibos</p>
      </header>
      <label className="mb-3 flex min-h-12 items-center gap-2.5 rounded-full bg-tile/90 px-4 shadow-lift ring-1 ring-inset ring-ink/7 focus-within:ring-2 focus-within:ring-purple">
        <SearchIcon className="size-[18px] shrink-0 text-ink-2" aria-hidden="true" />
        <input
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar cliente ou serviço"
          aria-label="Buscar cliente ou serviço"
          className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-2"
        />
      </label>
      <Segmented options={FILTROS} value={filtro} onChange={setFiltro} label="Mostrar" className="mb-4" />
      <ReadStateView state={estado} onRetry={() => void consulta.refetch()} errorTitle="Não foi possível carregar seu histórico" rows={5}>
        {(dia) => <Lista dia={dia} me={me} hoje={hoje} filtro={filtro} busca={busca} />}
      </ReadStateView>
    </>
  )
}

/** Histórico da profissional (lab `pro-10`): últimos 30 dias por dia, busca, Todos/Fechados/Faltas e recibo dos fechados. */
export function HistoricoProfissionalPage() {
  return <TelaDaProfissional slot="pro-historico">{(me, hoje) => <HistoricoDaProfissional me={me} hoje={hoje} />}</TelaDaProfissional>
}
