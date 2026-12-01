'use client'

import * as React from 'react'
import { useSearchParams } from 'next/navigation'
import { dataCurta, somarDias } from '@/features/shared/formato'
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon, ZapIcon } from 'lucide-react'

import { ReadStateView, Segmented } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { minutosAgora } from '@/features/shared/formato'
import { useGrade } from '../hooks/use-grade'
import { useAtualizadoHa } from '@/features/shared/live'
import type { ShellMe } from '@/features/shell'
import { cn } from '@/lib/utils'
import { hm, situacaoDe, tituloDoDia, type BlocoDoDia } from '../model/agenda-model'
import { GradeDoDia, type SoltarEm } from '../components/grade-do-dia'
import { PainelAtendimento } from './painel-atendimento'
import { PainelChegouSemHorario } from './painel-chegou-sem-horario'
import { PainelMarcar, type PedidoDeMarcar, type ProfissionalRef } from './painel-marcar'
import { PainelRemarcar, type PedidoDeRemarcar } from './painel-remarcar'
import { SemanaView } from '../components/semana-view'
import { useBalcao, useSemana } from '../hooks/use-agenda-dados'

type Vista = 'dia' | 'semana'

export const ACAO_CHEGOU = 'chegou-sem-horario'

const botaoRedondo = cn('grid size-10 place-items-center rounded-full bg-tile/90 shadow-lift ring-1 ring-inset ring-ink/7 disabled:opacity-40', focusRing)

/**
 * Agenda do balcão no computador (lab `desk-06` … `desk-10`): colunas por profissional, encaixe na lacuna,
 * chegou sem horário, remarcar arrastando (ou pelo teclado) com confirmação, e a semana com ocupação.
 * Gestora e recepcionista; nenhum valor em dinheiro. O que vale como horário livre é decisão do servidor.
 */
export function AgendaDesktop({ me }: { me: ShellMe }) {
  const [escolhido, setEscolhido] = React.useState<string | null>(null)
  const [vista, setVista] = React.useState<Vista>('dia')
  const [aberto, setAberto] = React.useState<string | null>(null)
  const [marcar, setMarcar] = React.useState<PedidoDeMarcar | null>(null)
  const [remarcar, setRemarcar] = React.useState<PedidoDeRemarcar | null>(null)
  // "Chegou sem horário" no Início abre este painel: `/agenda?acao=chegou-sem-horario`.
  const pedidoDaUrl = useSearchParams().get('acao') === ACAO_CHEGOU
  const [chegou, setChegou] = React.useState(pedidoDaUrl)
  const atualizado = useAtualizadoHa()
  React.useEffect(() => {
    if (!pedidoDaUrl) return
    const url = new URL(window.location.href)
    url.searchParams.delete('acao')
    window.history.replaceState(null, '', url.pathname + url.search)
  }, [pedidoDaUrl])

  const hojeQ = useBalcao(me.salonId, null)
  const hoje = 'value' in hojeQ.estado ? hojeQ.estado.value : null
  const diaQ = useBalcao(me.salonId, escolhido)
  const balcaoDoDia = 'value' in diaQ.estado ? diaQ.estado.value : null
  const dia = escolhido ?? balcaoDoDia?.data ?? hoje?.data ?? null
  const gradeQ = useGrade(me.salonId, dia)
  const semanaQ = useSemana(me.salonId, dia, vista === 'semana')
  const grade = 'value' in gradeQ.estado ? gradeQ.estado.value : null
  const agoraMin = hoje ? minutosAgora(hoje) : null

  const profissionais = React.useMemo<ProfissionalRef[]>(
    () => grade?.profissionais.map((p) => ({ id: p.profissionalId, nome: p.nome })) ?? balcaoDoDia?.equipe?.map((m) => m.profissional) ?? [],
    [grade, balcaoDoDia],
  )
  const blocoAberto = React.useMemo<BlocoDoDia | null>(() => {
    if (!grade || !aberto) return null
    for (const p of grade.profissionais) {
      const a = p.agendamentos.find((x) => x.id === aberto)
      if (a) return { id: a.id, profissionalId: p.profissionalId, inicio: a.slotInicio, fim: a.slotFim, cliente: a.cliente, servico: a.servico, adicionais: a.adicionais, status: a.status, situacao: situacaoDe(a.status), observacoes: a.observacoes ?? null, hora: a.hora }
    }
    return null
  }, [grade, aberto])

  const passo = vista === 'semana' ? 7 : 1
  const mover = (n: number) => dia && setEscolhido(somarDias(dia, n * passo))
  const irParaHoje = hoje ? () => setEscolhido(null) : undefined
  const ehHoje = !!hoje && dia === hoje.data
  const titulo = vista === 'semana' ? 'Semana' : dia ? tituloDoDia(dia, hoje?.data ?? null, dataCurta) : 'Agenda'
  const nomeDe = (id: string) => profissionais.find((p) => p.id === id)?.nome ?? ''

  return (
    <main data-slot="agenda-desktop" data-papel={me.papel} className="flex flex-1 min-w-0 flex-col gap-3.5 px-6 py-5">
      <header className="flex flex-wrap items-center gap-3">
        <div className="min-w-[200px] flex-1">
          <div className="flex items-center gap-1.5 text-meta text-ink-3">
            {me.papel === 'recepcionista' ? `${me.nome} · recepção` : 'Agenda do salão'} ·
            <span className="inline-block size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            <span>Atualizado agora</span>
          </div>
          <h1 className="text-heading font-semibold tracking-[-0.02em] text-ink">{titulo}</h1>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={vista === 'semana' ? 'Semana anterior' : 'Dia anterior'}
            onClick={() => mover(-1)}
            disabled={!dia}
            className="grid size-[38px] place-items-center rounded-full bg-white/80 shadow-lift ring-1 ring-inset ring-ink/7 disabled:opacity-35 transition hover:bg-white"
          >
            <ChevronLeftIcon className="size-[18px]" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={irParaHoje}
            disabled={!irParaHoje || (escolhido === null)}
            className="min-h-[38px] rounded-full bg-white/80 px-4 text-body-sm font-semibold text-ink shadow-lift ring-1 ring-inset ring-ink/7 disabled:opacity-35 transition hover:bg-white"
          >
            Hoje
          </button>
          <button
            type="button"
            aria-label={vista === 'semana' ? 'Próxima semana' : 'Próximo dia'}
            onClick={() => mover(1)}
            disabled={!dia}
            className="grid size-[38px] place-items-center rounded-full bg-white/80 shadow-lift ring-1 ring-inset ring-ink/7 disabled:opacity-35 transition hover:bg-white"
          >
            <ChevronRightIcon className="size-[18px]" aria-hidden="true" />
          </button>
        </div>
        <div className="w-[200px]">
          <Segmented<Vista>
            label="Visão da agenda"
            value={vista}
            onChange={setVista}
            options={[{ id: 'dia', label: 'Dia' }, { id: 'semana', label: 'Semana' }]}
          />
        </div>
        <button
          type="button"
          onClick={() => setChegou(true)}
          disabled={!hoje}
          className={cn('inline-flex h-[42px] items-center gap-2 rounded-full bg-tile-2 px-4 text-body font-semibold text-ink hover:bg-ink/8 disabled:opacity-50 transition', focusRing)}
        >
          <ZapIcon className="size-[17px]" aria-hidden="true" />
          Chegou sem horário
        </button>
        <button
          type="button"
          onClick={() => dia && setMarcar({ profissionalId: null, data: dia, hora: null, rotulo: 'cliente ligou ou chamou no WhatsApp' })}
          disabled={!dia || profissionais.length === 0}
          className="inline-flex h-[42px] items-center gap-2 rounded-full bg-gradient-to-r from-purple to-[#7B63C7] px-5 text-body font-semibold text-white shadow-[0_4px_14px_rgba(144,122,214,.35)] hover:brightness-105 disabled:opacity-50 transition"
        >
          <PlusIcon className="size-[18px]" aria-hidden="true" />
          Marcar horário
        </button>
      </header>

      {vista === 'dia' ? (
        <ReadStateView
          state={dia ? gradeQ.estado : hojeQ.estado.status === 'error' ? hojeQ.estado : { status: 'loading' }}
          onRetry={() => void (dia ? gradeQ.consulta.refetch() : hojeQ.consulta.refetch())}
          errorTitle="Não foi possível carregar a agenda"
          errorDescription="Nada foi apagado. Confira a internet e tente de novo."
          rows={6}
        >
          {(g) =>
            g.profissionais.length === 0 ? (
              <p className="rounded-tile bg-tile/90 p-8 text-center text-body text-ink-2 shadow-lift ring-1 ring-inset ring-ink/7">Nenhuma profissional cadastrada.</p>
            ) : (
              <GradeDoDia
                key={g.dataISO}
                grade={g}
                balcao={balcaoDoDia}
                agoraMin={agoraMin}
                onAbrir={(b) => setAberto(b.id)}
                onEncaixar={(f) => dia && setMarcar({ profissionalId: f.profissionalId, data: dia, hora: hm(f.inicio), faixaMin: f.fim - f.inicio, rotulo: `encaixe às ${hm(f.inicio)}` })}
                onSoltar={(s: SoltarEm) => setRemarcar({ bloco: s.bloco, dataAtual: g.dataISO, destino: s.destino })}
              />
            )
          }
        </ReadStateView>
      ) : (
        <ReadStateView state={semanaQ.estado} onRetry={() => void semanaQ.consulta.refetch()} errorTitle="Não foi possível carregar a semana" errorDescription="Nada foi apagado. Tente de novo." rows={5}>
          {(s) => <SemanaView semana={s} hoje={hoje?.data ?? null} onAbrirDia={(d) => { setEscolhido(d); setVista('dia') }} />}
        </ReadStateView>
      )}

      <PainelAtendimento
        bloco={blocoAberto}
        profissionalNome={blocoAberto ? nomeDe(blocoAberto.profissionalId) : ''}
        data={dia ?? ''}
        ehHoje={ehHoje}
        me={me}
        onClose={() => setAberto(null)}
        onRemarcar={(b) => { setAberto(null); if (dia) setRemarcar({ bloco: b, dataAtual: dia, destino: null }) }}
      />
      <PainelMarcar open={marcar !== null} onClose={() => setMarcar(null)} me={me} profissionais={profissionais} pedido={marcar} hoje={hoje?.data ?? dia ?? ''} agoraMin={agoraMin} modo="side" />
      <PainelRemarcar pedido={remarcar} onClose={() => setRemarcar(null)} me={me} profissionais={profissionais} hoje={hoje?.data ?? dia ?? ''} agoraMin={agoraMin} />
      <PainelChegouSemHorario
        open={chegou}
        onClose={() => setChegou(false)}
        salaoId={me.salonId}
        profissionais={profissionais}
        balcao={hoje}
        carregandoBalcao={hojeQ.consulta.isPending}
        onTentarDeNovo={() => void hojeQ.consulta.refetch()}
        agoraMin={agoraMin}
        onEscolher={(p) => { setChegou(false); setMarcar(p) }}
      />
    </main>
  )
}
