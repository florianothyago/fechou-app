'use client'

import * as React from 'react'
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon, ZapIcon } from 'lucide-react'

import { ReadStateView, Segmented } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { dataCurta, minutosAgora, somarDias } from '@/features/inicio/hoje-model'
import { useGrade } from '@/features/gestora-mobile/use-grade'
import { useAtualizadoHa } from '@/features/shared/live'
import type { ShellMe } from '@/features/shell/shell-session'
import { cn } from '@/lib/utils'
import { hm, situacaoDe, tituloDoDia, type BlocoDoDia } from './agenda-model'
import { GradeDoDia, type SoltarEm } from './grade-do-dia'
import { PainelAtendimento } from './painel-atendimento'
import { PainelChegouSemHorario } from './painel-chegou-sem-horario'
import { PainelMarcar, type PedidoDeMarcar, type ProfissionalRef } from './painel-marcar'
import { PainelRemarcar, type PedidoDeRemarcar } from './painel-remarcar'
import { SemanaView } from './semana-view'
import { useBalcao, useSemana } from './use-agenda-dados'

type Vista = 'dia' | 'semana'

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
  const [chegou, setChegou] = React.useState(false)
  const atualizado = useAtualizadoHa()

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
    <main data-slot="agenda-desktop" data-papel={me.papel} className="mx-auto flex w-full max-w-[1240px] flex-col gap-4 px-5 py-6 lg:px-7">
      <header className="flex flex-wrap items-center gap-3">
        <div className="min-w-[200px] flex-1">
          <div className="text-[12.5px] text-ink-2">Agenda do salão{atualizado ? ` · ${atualizado}` : ''}</div>
          <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-ink">{titulo}</h1>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" aria-label={vista === 'semana' ? 'Semana anterior' : 'Dia anterior'} onClick={() => mover(-1)} disabled={!dia} className={botaoRedondo}>
            <ChevronLeftIcon className="size-[18px]" aria-hidden="true" />
          </button>
          <button type="button" onClick={irParaHoje} disabled={!irParaHoje || (escolhido === null)} className={cn('min-h-10 rounded-full bg-tile-2 px-4 text-[13.5px] font-semibold text-ink disabled:opacity-50', focusRing)}>
            Hoje
          </button>
          <button type="button" aria-label={vista === 'semana' ? 'Próxima semana' : 'Próximo dia'} onClick={() => mover(1)} disabled={!dia} className={botaoRedondo}>
            <ChevronRightIcon className="size-[18px]" aria-hidden="true" />
          </button>
        </div>
        <Segmented<Vista> label="Visão da agenda" value={vista} onChange={setVista} options={[{ id: 'dia', label: 'Dia' }, { id: 'semana', label: 'Semana' }]} />
        <button
          type="button"
          onClick={() => setChegou(true)}
          disabled={!hoje}
          className={cn('inline-flex min-h-10 items-center gap-2 rounded-full bg-tile-2 px-4 text-[13.5px] font-semibold text-ink disabled:opacity-50', focusRing)}
        >
          <ZapIcon className="size-[17px]" aria-hidden="true" />
          Chegou sem horário
        </button>
        <button
          type="button"
          onClick={() => dia && setMarcar({ profissionalId: null, data: dia, hora: null })}
          disabled={!dia || profissionais.length === 0}
          className={cn('inline-flex min-h-10 items-center gap-2 rounded-full bg-action px-5 text-[13.5px] font-semibold text-white hover:bg-action-h disabled:opacity-50', focusRing)}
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
              <p className="rounded-tile bg-tile/90 p-8 text-center text-[13.5px] text-ink-2 shadow-lift ring-1 ring-inset ring-ink/7">Nenhuma profissional cadastrada.</p>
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
        agoraMin={agoraMin}
        onEscolher={(p) => { setChegou(false); setMarcar(p) }}
      />
    </main>
  )
}
