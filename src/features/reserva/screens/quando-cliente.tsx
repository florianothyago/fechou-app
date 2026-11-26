'use client'

import * as React from 'react'
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { BellIcon, CheckIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, ZapIcon } from 'lucide-react'

import { ReadStateView } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { dataExtensa } from '@/features/shared/formato'
import { toReadState } from '@/features/shared/query'
import { cn } from '@/lib/utils'
import { carregarDia, carregarMes, type ConsultaDisponibilidade, type DisponibilidadeMes, type NivelDoDia } from '../api/reserva-client'
import { dataCurta, diaClicavel, domingoDa, horariosUnicos, mesDe, mesEAno, porTurno, rotuloDoDia, somarDias, type HorarioLivre } from '../model/model'

const INICIAIS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
/** Meses que o atalho "Próximo horário livre" percorre (agenda aberta por até ~60 dias). */
const MESES_DO_ATALHO = 3

const chaveBase = (c: ConsultaDisponibilidade) => ['reserva', c.slug, 'disponibilidade', c.servicoId, c.adicionais.join(','), c.profissionalId ?? 'qualquer'] as const
export const chaveDoMes = (c: ConsultaDisponibilidade, mes: string) => [...chaveBase(c), 'mes', mes] as const
export const chaveDoDia = (c: ConsultaDisponibilidade, data: string) => [...chaveBase(c), 'dia', data] as const

const proximoMes = (mes: string) => {
  const [a, m] = mes.split('-').map(Number)
  return m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, '0')}`
}
const mesAnterior = (mes: string) => {
  const [a, m] = mes.split('-').map(Number)
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`
}

type InfoDoDia = { nivel: NivelDoDia; listaEspera: boolean }

export interface QuandoClienteProps {
  consulta: ConsultaDisponibilidade
  hoje: string
  dia: string
  horario: HorarioLivre | null
  /** Horários que o servidor recusou nesta sessão (alguém reservou antes): aparecem riscados. */
  tomados: ReadonlySet<string>
  /** Dias em que a cliente já entrou na lista de espera nesta sessão. */
  naEspera: ReadonlySet<string>
  /** Só horários a partir deste (`AAAA-MM-DDTHH:mm`): segunda reserva, "depois do seu". */
  aPartirDe?: string | null
  onDia: (data: string) => void
  onHorario: (h: HorarioLivre) => void
  /** Sem ele (remarcar pelo link), o dia lotado não oferece lista de espera. */
  onEspera?: (data: string) => void
}

/**
 * "Quando?" da cliente (lab `v3-cal.js` `Picker`): atalho para o próximo horário livre, um calendário só (semana que
 * abre no mês) com ponto de disponibilidade por dia e os horários do dia por turno. Tudo vem de
 * `GET /api/agenda/disponibilidade` (janela, antecedência e fuso aplicados no servidor); a tela só pinta e habilita.
 */
export function QuandoCliente({ consulta, hoje, dia, horario, tomados, naEspera, aPartirDe, onDia, onHorario, onEspera }: QuandoClienteProps) {
  const livres = (r: Parameters<typeof horariosUnicos>[0]) => horariosUnicos(r).filter((h) => !aPartirDe || h.inicio.slice(0, 16) >= aPartirDe)
  const queryClient = useQueryClient()
  const [aberto, setAberto] = React.useState(false)
  // A semana/mês visível acompanha o dia escolhido; as setas só a movem até a próxima escolha.
  const [navegacao, setNavegacao] = React.useState({ dia, ancora: dia })
  const ancora = navegacao.dia === dia ? navegacao.ancora : dia
  const setAncora = (a: string) => setNavegacao({ dia, ancora: a })

  const semana = domingoDa(ancora)
  const diasVisiveis = aberto ? diasDoMes(mesDe(ancora)) : Array.from({ length: 7 }, (_, i) => somarDias(semana, i))
  const meses = [...new Set(diasVisiveis.filter(Boolean).map((d) => mesDe(d as string)))]

  const consultasMes = useQueries({
    queries: meses.map((mes) => ({
      queryKey: chaveDoMes(consulta, mes),
      queryFn: ({ signal }: { signal: AbortSignal }) => carregarMes(consulta, mes, signal),
      staleTime: 30_000,
    })),
  })
  const niveis = new Map<string, InfoDoDia>()
  let ultimoDiaAberto: string | null = null
  for (const q of consultasMes) {
    const dados = q.data as DisponibilidadeMes | undefined
    if (dados?.ultimoDiaAberto) ultimoDiaAberto = dados.ultimoDiaAberto
    for (const d of dados?.dias ?? []) niveis.set(d.data, d)
  }
  const fimAberto = ultimoDiaAberto ?? somarDias(hoje, 60)

  const proximo = useQuery({
    queryKey: [...chaveBase(consulta), 'proximo', hoje],
    staleTime: 30_000,
    queryFn: async () => {
      let mes = mesDe(hoje)
      for (let i = 0; i < MESES_DO_ATALHO; i += 1, mes = proximoMes(mes)) {
        const m = await queryClient.fetchQuery({ queryKey: chaveDoMes(consulta, mes), queryFn: ({ signal }) => carregarMes(consulta, mes, signal), staleTime: 30_000 })
        for (const d of m.dias.filter((x) => x.data >= hoje && (x.nivel === 'livre' || x.nivel === 'pouco'))) {
          const r = await queryClient.fetchQuery({ queryKey: chaveDoDia(consulta, d.data), queryFn: ({ signal }) => carregarDia(consulta, d.data, signal), staleTime: 15_000 })
          const livre = livres(r).find((h) => !tomados.has(h.inicio))
          if (livre) return livre
        }
      }
      return null
    },
  })

  const consultaDia = useQuery({
    queryKey: chaveDoDia(consulta, dia),
    queryFn: ({ signal }) => carregarDia(consulta, dia, signal),
    staleTime: 15_000,
  })

  const info = niveis.get(dia)
  const inicioDaVista = aberto ? `${mesDe(ancora)}-01` : semana
  const podeVoltar = aberto ? mesDe(ancora) > mesDe(hoje) : semana > domingoDa(hoje)
  const andar = (sentido: 1 | -1) => {
    if (aberto) setAncora(`${sentido === 1 ? proximoMes(mesDe(ancora)) : mesAnterior(mesDe(ancora))}-01`)
    else setAncora(somarDias(semana, 7 * sentido))
  }
  const escolherProximo = () => {
    if (!proximo.data) return
    onDia(proximo.data.inicio.slice(0, 10))
    onHorario(proximo.data)
  }

  return (
    <div data-slot="quando-cliente" className="flex flex-col">
      {proximo.data ? (
        <button
          type="button"
          aria-pressed={horario?.inicio === proximo.data.inicio}
          onClick={escolherProximo}
          className={cn(
            'mt-4 flex w-full items-center gap-3 rounded-[20px] bg-tile/90 px-3.5 py-3 text-left shadow-lift ring-1 ring-inset ring-ink/7 aria-pressed:ring-2 aria-pressed:ring-purple',
            focusRing,
          )}
        >
          <span aria-hidden="true" className="grid size-9 flex-none place-items-center rounded-chip bg-purple-50 text-purple-ink">
            <ZapIcon className="size-4" strokeWidth={2.2} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-px">
            <small className="text-meta text-ink-3">Próximo horário livre</small>
            <b className="text-title-sm font-semibold tracking-[-0.01em] text-ink">
              {rotuloDoDia(proximo.data.inicio.slice(0, 10), hoje)} · {proximo.data.hora}
            </b>
          </span>
          <ChevronRightIcon className="size-4 flex-none text-ink-3" aria-hidden="true" />
        </button>
      ) : null}

      <div className="mt-3 rounded-tile bg-tile/90 px-2.5 pt-3 pb-2 shadow-lift ring-1 ring-inset ring-ink/7">
        <div className="flex items-center justify-between pr-1 pb-2 pl-2">
          <button
            type="button"
            aria-expanded={aberto}
            onClick={() => setAberto((v) => !v)}
            className={cn('inline-flex min-h-11 items-center gap-1.5 text-[16px] font-semibold tracking-[-0.015em] text-ink', focusRing)}
          >
            {mesEAno(aberto ? `${mesDe(ancora)}-01` : somarDias(semana, 3))}
            <ChevronDownIcon className={cn('size-4 text-purple-ink transition-transform motion-reduce:transition-none', aberto && 'rotate-180')} aria-hidden="true" />
            <span className="sr-only">{aberto ? 'Ver só a semana' : 'Ver o mês inteiro'}</span>
          </button>
          <div className="flex gap-0.5">
            <button
              type="button"
              aria-label={aberto ? 'Mês anterior' : 'Semana anterior'}
              disabled={!podeVoltar}
              onClick={() => andar(-1)}
              className={cn('grid size-11 place-items-center rounded-full text-purple-ink disabled:text-ink-3 disabled:opacity-30', focusRing)}
            >
              <ChevronLeftIcon className="size-[18px]" aria-hidden="true" />
            </button>
            <button type="button" aria-label={aberto ? 'Próximo mês' : 'Próxima semana'} onClick={() => andar(1)} className={cn('grid size-11 place-items-center rounded-full text-purple-ink', focusRing)}>
              <ChevronRightIcon className="size-[18px]" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div aria-hidden="true" className="grid grid-cols-7 pb-0.5 text-center text-micro font-semibold text-ink-3">
          {INICIAIS.map((l, i) => (
            <span key={i}>{l}</span>
          ))}
        </div>
        <div role="group" aria-label={aberto ? 'Dias do mês' : 'Dias da semana'} data-inicio={inicioDaVista} className="grid grid-cols-7">
          {diasVisiveis.map((d, i) =>
            d ? (
              <Dia key={d} data={d} hoje={hoje} info={niveis.get(d)} escolhido={d === dia} onEscolher={() => onDia(d)} />
            ) : (
              <span key={`vazio-${i}`} aria-hidden="true" />
            ),
          )}
        </div>
        {aberto ? (
          <div className="mx-2 mt-1 flex items-center gap-3.5 border-t border-hair pt-2.5 pb-0.5 text-caption text-ink-3">
            <span className="inline-flex items-center gap-1.5">
              <i aria-hidden="true" className="size-[5px] rounded-full bg-green" />
              muitos horários
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i aria-hidden="true" className="size-[5px] rounded-full bg-amber" />
              poucos
            </span>
            <span className="ml-auto font-normal text-ink-3">agenda até {dataCurta(fimAberto)}</span>
          </div>
        ) : null}
      </div>

      <div className="mt-5 flex items-baseline justify-between px-0.5">
        <h3 className="text-title font-semibold tracking-[-0.015em] text-ink">{rotuloDoDia(dia, hoje)}</h3>
        {consultaDia.data && livres(consultaDia.data).length > 0 ? (
          <span className="text-label text-ink-3">
            {horariosUnicos(consultaDia.data).length} {horariosUnicos(consultaDia.data).length === 1 ? 'horário livre' : 'horários livres'}
          </span>
        ) : null}
      </div>

      <div className="mt-2">
        <ReadStateView
          state={toReadState(consultaDia)}
          onRetry={() => void consultaDia.refetch()}
          errorTitle="Não foi possível ver os horários"
          errorDescription="Nenhum horário aparece como livre por engano. Confira a internet e tente de novo."
          rows={2}
        >
          {(r) =>
            livres(r).length === 0 ? (
              <DiaSemHorario fechado={info?.nivel === 'fechado'} listaEspera={!!info?.listaEspera && !!onEspera} jaNaEspera={naEspera.has(dia)} onEspera={() => onEspera?.(dia)} />
            ) : (
              <Horarios horarios={livres(r)} escolhido={horario?.inicio ?? null} tomados={tomados} onEscolher={onHorario} />
            )
          }
        </ReadStateView>
      </div>
    </div>
  )
}

function diasDoMes(mes: string): Array<string | null> {
  const primeiro = `${mes}-01`
  const vazios = Array.from({ length: new Date(`${primeiro}T12:00:00Z`).getUTCDay() }, () => null)
  const dias: string[] = []
  for (let d = primeiro; mesDe(d) === mes; d = somarDias(d, 1)) dias.push(d)
  return [...vazios, ...dias]
}

const ROTULO_NIVEL: Record<NivelDoDia, string> = { livre: 'muitos horários', pouco: 'poucos horários', lotado: 'lotado', fechado: 'fechado' }

function Dia({ data, hoje, info, escolhido, onEscolher }: { data: string; hoje: string; info: InfoDoDia | undefined; escolhido: boolean; onEscolher: () => void }) {
  const clicavel = diaClicavel(info?.nivel, !!info?.listaEspera, data, hoje)
  const apagado = !info || data < hoje || info.nivel === 'fechado' || (info.nivel === 'lotado' && !info.listaEspera)
  const detalhe = info ? `${ROTULO_NIVEL[info.nivel]}${info.nivel === 'lotado' && info.listaEspera ? ', lista de espera' : ''}` : ''
  return (
    <button
      type="button"
      disabled={!clicavel}
      aria-pressed={escolhido}
      aria-label={`${dataExtensa(data)}${data === hoje ? ', hoje' : ''}${detalhe ? `, ${detalhe}` : ''}`}
      onClick={onEscolher}
      className={cn('group flex h-[50px] flex-col items-center justify-center gap-0.5 disabled:cursor-default', focusRing, 'rounded-full')}
    >
      <b
        className={cn(
          'grid size-[38px] place-items-center rounded-full text-[16px] font-medium tabular-nums transition-colors motion-reduce:transition-none',
          escolhido
            ? 'bg-ink font-semibold text-white shadow-[0_8px_18px_-8px_rgba(26,28,35,.55)]'
            : cn(
                'group-enabled:group-hover:bg-ink/6',
                data === hoje ? 'font-bold text-purple-ink' : 'text-ink',
                apagado && 'text-ink-3 opacity-40',
                info?.nivel === 'lotado' && 'text-ink-3 line-through decoration-ink/25',
              ),
        )}
      >
        {Number(data.slice(8, 10))}
      </b>
      <i
        aria-hidden="true"
        className={cn('size-1 rounded-full', data >= hoje && info?.nivel === 'livre' ? 'bg-green' : data >= hoje && info?.nivel === 'pouco' ? 'bg-amber' : 'bg-transparent')}
      />
    </button>
  )
}

function DiaSemHorario({ fechado, listaEspera, jaNaEspera, onEspera }: { fechado: boolean; listaEspera: boolean; jaNaEspera: boolean; onEspera: () => void }) {
  return (
    <div data-slot="dia-sem-horario" className="flex flex-col items-center gap-1 rounded-tile bg-tile/70 px-5 py-6 text-center shadow-soft ring-1 ring-inset ring-ink/6">
      <b className="text-title-sm font-semibold text-ink">{fechado ? 'Fechado neste dia' : 'Dia lotado'}</b>
      <span className="text-body-sm text-ink-2">Escolha outro dia no calendário.</span>
      {!fechado && listaEspera ? (
        jaNaEspera ? (
          <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-1 text-meta font-semibold text-green-ink">
            <CheckIcon className="size-3" strokeWidth={2.4} aria-hidden="true" />
            Você está na lista de espera deste dia
          </span>
        ) : (
          <button
            type="button"
            onClick={onEspera}
            className={cn('mt-2.5 inline-flex min-h-11 items-center gap-2 rounded-full bg-action px-4 text-body-lg font-semibold text-white shadow-[0_10px_22px_-10px_rgba(144,122,214,.8)]', focusRing)}
          >
            <BellIcon className="size-[15px]" strokeWidth={2} aria-hidden="true" />
            Me avise se abrir vaga
          </button>
        )
      ) : null}
    </div>
  )
}

function Horarios({ horarios, escolhido, tomados, onEscolher }: { horarios: HorarioLivre[]; escolhido: string | null; tomados: ReadonlySet<string>; onEscolher: (h: HorarioLivre) => void }) {
  return (
    <div className="flex flex-col gap-1">
      {porTurno(horarios).map(([turno, lista]) => (
        <section key={turno} aria-label={turno}>
          <h4 className="mt-2 mb-2 px-0.5 text-label font-medium text-ink-3">{turno}</h4>
          <div className="grid grid-cols-4 gap-2">
            {lista.map((h) => {
              const tomado = tomados.has(h.inicio)
              return (
                <button
                  key={h.inicio}
                  type="button"
                  disabled={tomado}
                  aria-pressed={escolhido === h.inicio}
                  aria-label={tomado ? `${h.hora}, acabou de ser reservado` : h.hora}
                  onClick={() => onEscolher(h)}
                  className={cn(
                    'min-h-11 rounded-[16px] text-button font-semibold tabular-nums shadow-lift ring-1 ring-inset ring-ink/7 transition-colors motion-reduce:transition-none',
                    escolhido === h.inicio ? 'bg-ink text-white' : 'bg-tile/90 text-ink hover:bg-tile-2',
                    tomado && 'text-ink-3 line-through opacity-50 shadow-none',
                    focusRing,
                  )}
                >
                  {h.hora}
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
