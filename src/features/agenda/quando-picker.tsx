'use client'

import * as React from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ChevronLeftIcon, ChevronRightIcon, Loader2Icon, ZapIcon } from 'lucide-react'

import { ReadStateView, Tile } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { dataCurta, dataExtensa, plural, somarDias } from '@/features/inicio/hoje-model'
import { requestJson } from '@/features/shared/http/request-json'
import { qk } from '@/features/shared/query'
import { cn } from '@/lib/utils'
import { decodificarHorarios } from './agenda-contract'
import { paraMinutos } from './agenda-model'
import { useHorariosLivres } from './use-agenda-dados'

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const INICIAIS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
/** Quantos dias à frente o atalho "Próximo horário livre" procura (cada dia é uma consulta ao servidor). */
const ALCANCE_DO_ATALHO_DIAS = 14

const diaDaSemana = (data: string) => new Date(Date.UTC(Number(data.slice(0, 4)), Number(data.slice(5, 7)) - 1, Number(data.slice(8, 10)), 12)).getUTCDay()
const domingoDa = (data: string) => somarDias(data, -diaDaSemana(data))

export interface EscolhaDeHorario {
  data: string
  hora: string | null
}

export interface QuandoPickerProps {
  salaoId: string
  slug: string | null
  profissionalId: string | null
  /** Duração do atendimento (serviço + adicionais, ou a do atendimento que será remarcado). */
  duracaoMin: number | null
  /** "Hoje" do salão (vem do servidor, nunca do relógio do navegador). */
  hoje: string
  /** Minuto do dia civil agora, para esconder horários que já passaram quando o dia é hoje. */
  agoraMin: number | null
  valor: EscolhaDeHorario
  onChange: (valor: EscolhaDeHorario) => void
}

function grupoDe(hora: string): 'Manhã' | 'Tarde' | 'Noite' {
  const h = Number(hora.slice(0, 2))
  return h < 12 ? 'Manhã' : h < 18 ? 'Tarde' : 'Noite'
}

/**
 * "Quando" do lab (`v3-cal.js` `Picker`): atalho para o próximo horário livre, semana com setas e horários do dia.
 * Disponibilidade vem do servidor (`GET /api/agenda/disponibilidade`); a tela só pinta e habilita.
 *
 * Diferença registrada: o lab também abre o mês inteiro com pontos de lotação; o contrato ainda não tem o nível por dia
 * (`disponibilidade?mes=`), então a visão de mês fica de fora até o servidor entregar esse dado.
 */
export function QuandoPicker({ salaoId, slug, profissionalId, duracaoMin, hoje, agoraMin, valor, onChange }: QuandoPickerProps) {
  const queryClient = useQueryClient()
  const [semana, setSemana] = React.useState(() => domingoDa(valor.data))
  const [procurando, setProcurando] = React.useState(false)
  const [semProximo, setSemProximo] = React.useState(false)
  const pronto = !!profissionalId && !!duracaoMin
  const { consulta, estado } = useHorariosLivres(salaoId, { slug, profissionalId, data: valor.data, duracaoMin, habilitado: pronto })

  const dias = Array.from({ length: 7 }, (_, i) => somarDias(semana, i))
  const meio = dias[3]
  const podeVoltar = somarDias(semana, -1) >= domingoDa(hoje)

  const escolherDia = (data: string) => {
    setSemProximo(false)
    onChange({ data, hora: null })
  }

  async function procurarProximo() {
    if (!slug || !profissionalId || !duracaoMin) return
    setProcurando(true)
    setSemProximo(false)
    try {
      for (let i = 0; i < ALCANCE_DO_ATALHO_DIAS; i += 1) {
        const data = somarDias(hoje, i)
        const livres = await queryClient.fetchQuery({
          queryKey: qk.agenda.horarios(salaoId, profissionalId, data, duracaoMin),
          queryFn: ({ signal }) =>
            requestJson(
              `/api/agenda/disponibilidade?slug=${encodeURIComponent(slug)}&profissionalId=${encodeURIComponent(profissionalId)}&data=${data}&duracaoServico=${duracaoMin}`,
              decodificarHorarios,
              { signal, cache: 'no-store' },
            ),
          staleTime: 15_000,
        })
        const futuros = data === hoje && agoraMin !== null ? livres.filter((h) => paraMinutos(h) >= agoraMin) : livres
        if (futuros.length > 0) {
          setSemana(domingoDa(data))
          onChange({ data, hora: futuros[0] })
          return
        }
      }
      setSemProximo(true)
    } catch {
      setSemProximo(true)
    } finally {
      setProcurando(false)
    }
  }

  return (
    <div data-slot="quando-picker" className="flex flex-col gap-3">
      <button
        type="button"
        disabled={!pronto || procurando}
        onClick={() => void procurarProximo()}
        className={cn(
          'flex min-h-14 items-center gap-3 rounded-tile bg-tile p-3 text-left shadow-lift ring-1 ring-inset ring-ink/7 transition-transform active:scale-[.985] disabled:opacity-55 motion-reduce:transition-none',
          focusRing,
        )}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-purple-50 text-purple-d">
          {procurando ? <Loader2Icon className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <ZapIcon className="size-4" aria-hidden="true" />}
        </span>
        <span className="min-w-0 flex-1">
          <small className="block text-[12px] text-ink-2">Próximo horário livre</small>
          <b className="block text-[14.5px] font-semibold text-ink">
            {pronto ? (semProximo ? 'Nenhum nos próximos dias' : 'Procurar agora') : 'Escolha a profissional e o serviço'}
          </b>
        </span>
        <ChevronRightIcon className="size-4 text-ink-3" aria-hidden="true" />
      </button>

      <Tile className="p-3">
        <div className="flex items-center justify-between gap-2 px-1">
          <b className="text-[15px] font-semibold text-ink">
            {MESES[Number(meio.slice(5, 7)) - 1].replace(/^./, (c) => c.toUpperCase())} {meio.slice(0, 4)}
          </b>
          <div className="flex gap-1">
            <button
              type="button"
              aria-label="Semana anterior"
              disabled={!podeVoltar}
              onClick={() => setSemana(somarDias(semana, -7))}
              className={cn('grid size-11 place-items-center rounded-full text-ink-2 disabled:opacity-35 md:size-9', focusRing)}
            >
              <ChevronLeftIcon className="size-[18px]" aria-hidden="true" />
            </button>
            <button type="button" aria-label="Próxima semana" onClick={() => setSemana(somarDias(semana, 7))} className={cn('grid size-11 place-items-center rounded-full text-purple-d md:size-9', focusRing)}>
              <ChevronRightIcon className="size-[18px]" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div aria-hidden="true" className="mt-1 grid grid-cols-7 text-center text-[11.5px] text-ink-3">
          {INICIAIS.map((l, i) => (
            <span key={i}>{l}</span>
          ))}
        </div>
        <div role="group" aria-label="Dias da semana" className="mt-1 grid grid-cols-7 gap-1">
          {dias.map((d) => {
            const passado = d < hoje
            const ativo = d === valor.data
            return (
              <button
                key={d}
                type="button"
                disabled={passado}
                aria-pressed={ativo}
                aria-label={`${dataExtensa(d)}${d === hoje ? ', hoje' : ''}`}
                onClick={() => escolherDia(d)}
                className={cn(
                  'flex min-h-12 flex-col items-center justify-center rounded-full text-[15px] font-semibold transition-colors motion-reduce:transition-none',
                  ativo ? 'bg-ink text-white' : passado ? 'text-ink-3/60' : 'text-ink hover:bg-ink/6',
                  focusRing,
                )}
              >
                {Number(d.slice(8, 10))}
                <i aria-hidden="true" className={cn('mt-0.5 size-1 rounded-full', d === hoje ? (ativo ? 'bg-white' : 'bg-purple') : 'bg-transparent')} />
              </button>
            )
          })}
        </div>
      </Tile>

      <div className="flex items-baseline justify-between px-0.5">
        <b className="text-[15px] font-semibold text-ink">{valor.data === hoje ? `Hoje, ${dataCurta(valor.data).split(', ').pop()}` : dataCurta(valor.data)}</b>
        <HorariosResumo estado={estado} hoje={hoje} data={valor.data} agoraMin={agoraMin} />
      </div>

      {!pronto ? (
        <p className="rounded-tile bg-tile-2 p-3 text-[13px] text-ink-2">Escolha o serviço para ver os horários livres de {profissionalId ? 'quem vai atender' : 'cada profissional'}.</p>
      ) : (
        <ReadStateView
          state={estado}
          onRetry={() => void consulta.refetch()}
          errorTitle="Não foi possível ver os horários"
          errorDescription="Nenhum horário aparece como livre por engano. Confira a internet e tente de novo."
          rows={2}
          isEmpty={(slots) => futuros(slots, valor.data, hoje, agoraMin).length === 0}
          empty={{ title: 'Sem horário livre neste dia', description: 'Escolha outro dia na semana acima.' }}
        >
          {(slots) => <ListaDeHorarios slots={futuros(slots, valor.data, hoje, agoraMin)} escolhido={valor.hora} onEscolher={(hora) => onChange({ data: valor.data, hora })} />}
        </ReadStateView>
      )}
    </div>
  )
}

function futuros(slots: string[], data: string, hoje: string, agoraMin: number | null): string[] {
  return data === hoje && agoraMin !== null ? slots.filter((h) => paraMinutos(h) >= agoraMin) : slots
}

function HorariosResumo({ estado, hoje, data, agoraMin }: { estado: ReturnType<typeof useHorariosLivres>['estado']; hoje: string; data: string; agoraMin: number | null }) {
  if (!('value' in estado)) return null
  const n = futuros(estado.value, data, hoje, agoraMin).length
  if (n === 0) return null
  return (
    <span className="text-[12.5px] text-ink-2">
      {n} {plural(n, 'horário livre', 'horários livres')}
    </span>
  )
}

function ListaDeHorarios({ slots, escolhido, onEscolher }: { slots: string[]; escolhido: string | null; onEscolher: (hora: string) => void }) {
  const grupos = (['Manhã', 'Tarde', 'Noite'] as const).map((g) => [g, slots.filter((h) => grupoDe(h) === g)] as const).filter(([, l]) => l.length > 0)
  return (
    <div className="flex flex-col gap-2.5">
      {grupos.map(([nome, lista]) => (
        <section key={nome} aria-label={nome}>
          <h4 className="mb-1.5 px-0.5 text-[12.5px] font-semibold text-ink-2">{nome}</h4>
          <div className="grid grid-cols-4 gap-2">
            {lista.map((hora) => (
              <button
                key={hora}
                type="button"
                aria-pressed={escolhido === hora}
                onClick={() => onEscolher(hora)}
                className={cn(
                  'min-h-11 rounded-[16px] text-[14px] font-semibold tabular-nums shadow-lift ring-1 ring-inset ring-ink/7 transition-colors motion-reduce:transition-none',
                  escolhido === hora ? 'bg-ink text-white' : 'bg-tile text-ink hover:bg-tile-2',
                  focusRing,
                )}
              >
                {hora}
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
