'use client'

import * as React from 'react'
import { BanIcon, ChevronLeftIcon, ChevronRightIcon, PlusIcon, UserXIcon } from 'lucide-react'
import { toast } from 'sonner'

import { Pill, PillGroup, PillTag, ReadStateView, Sheet3, toastUndo, type PillTone } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/features/inicio/avatar'
import { BotaoComando, useDesfazerNaoVeio } from '@/features/inicio/comandos-agenda'
import { dataExtensa, diasDaSemana, minutosAgora, plural, primeiroNome, semanaCurta, somarDias } from '@/features/inicio/hoje-model'
import { useHoje } from '@/features/inicio/use-hoje'
import type { ShellMe } from '@/features/shell/shell-session'
import { cn } from '@/lib/utils'
import { AvisoComputador } from './aviso-computador'
import type { Grade, GradeAgendamento, GradeProfissional } from './grade-contract'
import { useGrade } from './use-grade'

/** Altura de uma hora na linha do tempo (lab `PX`). */
const PX_POR_HORA = 62
/** Menor espaço que vira "livre · encaixar" (lab: 45 min). */
const LIVRE_MIN = 45

const STATUS: Record<string, { texto: string; tom: PillTone; apagado?: boolean; cor: string }> = {
  agendado: { texto: 'Agendado', tom: 'neutral', cor: 'bg-ink/25' },
  em_atendimento: { texto: 'Em atendimento', tom: 'info', cor: 'bg-coral' },
  finalizado: { texto: 'Fechado', tom: 'ok', cor: 'bg-green' },
  cancelado: { texto: 'Cancelado', tom: 'bad', apagado: true, cor: 'bg-ink/25' },
  nao_compareceu: { texto: 'Não veio', tom: 'warn', apagado: true, cor: 'bg-amber' },
}

function statusDe(status: string) {
  return STATUS[status] ?? { texto: status, tom: 'neutral' as PillTone, cor: 'bg-ink/25' }
}

const ocupa = (a: GradeAgendamento) => a.status !== 'cancelado' && a.status !== 'nao_compareceu'
const hm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
const paraMinutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5))

function livresDe(prof: GradeProfissional, abertura: number, fechamento: number, apartirDe: number): Array<[number, number]> {
  const lista = prof.agendamentos.filter(ocupa).sort((a, b) => a.slotInicio - b.slotInicio)
  const livres: Array<[number, number]> = []
  let cur = Math.max(abertura, apartirDe)
  for (const a of lista) {
    if (a.slotInicio - cur >= LIVRE_MIN) livres.push([cur, a.slotInicio])
    cur = Math.max(cur, a.slotFim)
  }
  if (fechamento - cur >= LIVRE_MIN) livres.push([cur, fechamento])
  return livres
}

function DiasDaSemana({ dia, hoje, onEscolher }: { dia: string; hoje: string; onEscolher: (d: string) => void }) {
  return (
    <div role="group" aria-label="Dias da semana" className="grid grid-cols-7 gap-1.5">
      {diasDaSemana(dia).map((d) => {
        const ativo = d === dia
        return (
          <button
            key={d}
            type="button"
            aria-pressed={ativo}
            aria-label={`${dataExtensa(d)}${d === hoje ? ', hoje' : ''}`}
            onClick={() => onEscolher(d)}
            className={cn(
              'flex min-h-[62px] flex-col items-center justify-center gap-0.5 rounded-[18px] px-1 text-[11.5px] transition-colors duration-200 ease-standard',
              ativo ? 'bg-ink text-white' : 'bg-tile/70 text-ink-2 shadow-lift ring-1 ring-inset ring-ink/7',
              focusRing,
            )}
          >
            <span>{semanaCurta(d)}</span>
            <b className="text-[17px] leading-none font-semibold">{Number(d.slice(8, 10))}</b>
            <i aria-hidden="true" className={cn('size-1 rounded-full', d === hoje ? (ativo ? 'bg-white' : 'bg-purple') : 'bg-transparent')} />
          </button>
        )
      })}
    </div>
  )
}

interface LinhaDoTempoProps {
  grade: Grade
  prof: GradeProfissional
  agoraMin: number | null
  onAbrir: (a: GradeAgendamento) => void
}

function LinhaDoTempo({ grade, prof, agoraMin, onAbrir }: LinhaDoTempoProps) {
  const abertura = paraMinutos(grade.horaAbertura)
  const fechamento = paraMinutos(grade.horaFechamento)
  const h0 = Math.floor(abertura / 60)
  const h1 = Math.ceil(fechamento / 60)
  const y = (min: number) => ((min - h0 * 60) / 60) * PX_POR_HORA
  const livres = livresDe(prof, abertura, fechamento, agoraMin !== null ? Math.ceil(agoraMin / 15) * 15 : 0)

  return (
    <div data-slot="gm-linha-do-tempo" className="relative" style={{ height: (h1 - h0) * PX_POR_HORA }}>
      {Array.from({ length: h1 - h0 + 1 }, (_, i) => (
        <div key={i} aria-hidden="true" className="absolute inset-x-0 flex items-start" style={{ top: i * PX_POR_HORA }}>
          <span className="w-12 -translate-y-1/2 text-[11.5px] tabular-nums text-ink-2">{String(h0 + i).padStart(2, '0')}:00</span>
          <i className="mt-0 h-px flex-1 bg-hair" />
        </div>
      ))}
      <div className="absolute inset-y-0 right-0 left-12">
        {livres.map(([ini, fim]) => (
          <div
            key={`livre-${ini}`}
            data-slot="gm-livre"
            className="absolute inset-x-0 flex items-center rounded-[16px] bg-purple/5 px-3 text-[12px] font-semibold text-purple-d ring-[1.5px] ring-inset ring-purple/35"
            style={{ top: y(ini) + 2, height: y(fim) - y(ini) - 4 }}
          >
            <PlusIcon className="mr-1 size-3 shrink-0" aria-hidden="true" />
            {fim - ini} min livres
          </div>
        ))}
        {prof.agendamentos.map((a) => {
          const st = statusDe(a.status)
          const altura = y(a.slotFim) - y(a.slotInicio) - 4
          const curto = altura < 52
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => onAbrir(a)}
              aria-label={`${a.cliente}, ${a.hora} às ${hm(a.slotFim)}, ${a.servico}, ${st.texto}`}
              className={cn(
                'absolute inset-x-0 overflow-hidden rounded-[16px] bg-tile px-3 text-left shadow-lift ring-1 ring-inset ring-ink/7 transition-transform active:scale-[.985] motion-reduce:transition-none',
                st.apagado && 'opacity-55',
                curto ? 'flex items-center gap-2 py-1' : 'py-2',
                focusRing,
              )}
              style={{ top: y(a.slotInicio) + 2, height: altura }}
            >
              <i aria-hidden="true" className={cn('absolute inset-y-2 left-0 w-[3px] rounded-r-full', st.cor)} />
              <b className="block truncate text-[14px] font-semibold text-ink">{a.cliente}</b>
              <span className={cn('block truncate text-[12px] text-ink-2', curto && 'ml-auto shrink-0')}>
                {a.hora}–{hm(a.slotFim)}
                {curto ? '' : ` · ${[a.servico, ...a.adicionais].join(' + ')}`}
              </span>
              {!curto ? (
                <span className="mt-1 inline-flex">
                  <PillTag tone={st.tom}>{st.texto}</PillTag>
                </span>
              ) : null}
            </button>
          )
        })}
        {agoraMin !== null && agoraMin >= h0 * 60 && agoraMin <= h1 * 60 ? (
          <div data-slot="gm-agora" aria-label={`Agora, ${hm(agoraMin)}`} className="pointer-events-none absolute inset-x-0 z-10 flex items-center" style={{ top: y(agoraMin) }}>
            <span className="absolute -left-12 -translate-y-1/2 text-[11.5px] font-semibold tabular-nums text-coral">
              {hm(agoraMin)}
            </span>
            <i className="-ml-1 size-2.5 rounded-full bg-coral ring-2 ring-white" />
            <i className="h-px flex-1 bg-coral" />
          </div>
        ) : null}
      </div>
    </div>
  )
}

type ModoDaFolha = 'detalhe' | 'cancelar'

function FolhaDoAtendimento({
  item,
  prof,
  me,
  onFechar,
}: {
  item: GradeAgendamento | null
  prof: GradeProfissional | null
  me: ShellMe
  onFechar: () => void
}) {
  const [modo, setModo] = React.useState<ModoDaFolha>('detalhe')
  const scope = React.useMemo(() => ({ salonId: me.salonId, userId: me.id }), [me.salonId, me.id])
  const desfazer = useDesfazerNaoVeio(scope)
  const fechar = () => {
    setModo('detalhe')
    onFechar()
  }
  const st = item ? statusDe(item.status) : null
  const aberto = item ? item.status === 'agendado' : false
  const primeiro = item ? primeiroNome(item.cliente) : ''

  return (
    <Sheet3
      open={item !== null}
      onOpenChange={(a) => !a && fechar()}
      title={modo === 'cancelar' && item ? `Cancelar o atendimento de ${primeiro}?` : (item?.cliente ?? 'Atendimento')}
      description={
        item
          ? modo === 'cancelar'
            ? `${item.hora} com ${prof ? primeiroNome(prof.nome) : 'a profissional'}. O horário fica livre.`
            : `${item.hora}–${hm(item.slotFim)} · com ${prof?.nome ?? ''}`
          : undefined
      }
    >
      {item && st ? (
        modo === 'cancelar' ? (
          <div className="flex flex-col gap-2.5">
            <BotaoComando
              acao="cancelar"
              agendamentoId={item.id}
              scope={scope}
              rotulo="Cancelar atendimento"
              className="min-h-12 w-full bg-red text-white"
              aoConfirmar={() => {
                toast(`Atendimento de ${primeiro} cancelado`)
                fechar()
              }}
            />
            <button type="button" onClick={() => setModo('detalhe')} className={cn('min-h-12 rounded-full bg-tile-2 px-4 text-[14px] font-semibold text-ink', focusRing)}>
              Voltar
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center gap-3">
              <Avatar nome={item.cliente} tamanho={48} />
              <div className="min-w-0 flex-1 text-[13.5px] text-ink-2">{[item.servico, ...item.adicionais].join(' + ')}</div>
              <PillTag tone={st.tom}>{st.texto}</PillTag>
            </div>
            {item.observacoes ? (
              <p className="rounded-tile bg-tile-2 p-3 text-[13px] text-ink-2">{item.observacoes}</p>
            ) : null}
            {aberto ? (
              <div className="grid grid-cols-2 gap-2">
                <BotaoComando
                  acao="no-show"
                  agendamentoId={item.id}
                  scope={scope}
                  rotulo="Não veio"
                  icone={<UserXIcon className="size-4" aria-hidden="true" />}
                  className="min-h-12 w-full bg-tile-2 text-ink"
                  aoConfirmar={() => {
                    const mensagem = `${primeiro} marcada como não compareceu`
                    if (me.papel === 'gestor') toastUndo(mensagem, () => void desfazer(item.id))
                    else toast(mensagem)
                    fechar()
                  }}
                />
                <button
                  type="button"
                  onClick={() => setModo('cancelar')}
                  className={cn('inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full bg-tile-2 px-4 text-[13px] font-semibold text-red', focusRing)}
                >
                  <BanIcon className="size-4" aria-hidden="true" />
                  Cancelar
                </button>
              </div>
            ) : null}
            <AvisoComputador titulo="Fechar comanda e reagendar ficam no computador" />
          </div>
        )
      ) : null}
    </Sheet3>
  )
}

function Corpo({ grade, me, agoraMin, profId, onProf }: { grade: Grade; me: ShellMe; agoraMin: number | null; profId: string | null; onProf: (id: string) => void }) {
  const [aberto, setAberto] = React.useState<{ id: string } | null>(null)
  const prof = grade.profissionais.find((p) => p.profissionalId === profId) ?? grade.profissionais[0] ?? null
  if (!prof) {
    return <div className="rounded-tile bg-tile/90 p-6 text-center text-[13.5px] text-ink-2 shadow-lift ring-1 ring-inset ring-ink/7">Nenhuma profissional cadastrada.</div>
  }
  const doDia = prof.agendamentos.filter(ocupa).length
  const selecionado = aberto ? (prof.agendamentos.find((a) => a.id === aberto.id) ?? null) : null
  return (
    <>
      <PillGroup label="Profissional" className="mt-3">
        {grade.profissionais.map((p) => (
          <Pill key={p.profissionalId} pressed={p.profissionalId === prof.profissionalId} icon={<Avatar nome={p.nome} tamanho={26} />} onClick={() => onProf(p.profissionalId)}>
            {primeiroNome(p.nome)}
          </Pill>
        ))}
      </PillGroup>
      <p className="mt-3 text-[13px] text-ink-2" data-slot="gm-resumo-dia">
        <b className="font-semibold text-ink">
          {doDia} {plural(doDia, 'atendimento', 'atendimentos')}
        </b>
        {' · '}
        {prof.nome}
      </p>
      <div className="mt-3">
        <LinhaDoTempo grade={grade} prof={prof} agoraMin={agoraMin} onAbrir={(a) => setAberto({ id: a.id })} />
      </div>
      <AvisoComputador titulo="Marcar horário e encaixar ficam no computador" className="mt-4">
        Aqui você vê o dia, marca quem não veio e cancela.
      </AvisoComputador>
      <FolhaDoAtendimento item={selecionado} prof={prof} me={me} onFechar={() => setAberto(null)} />
    </>
  )
}

/**
 * Agenda da gestora no celular (lab `gm-02`): uma profissional por vez, dias da semana no alto, horários livres
 * como espaço informativo. Leitura: `GET /api/agenda-grid` (a hora do salão e o "hoje" vêm de `GET /api/agenda/hoje`).
 * Sem valores em dinheiro. Ações de computador (marcar, encaixar, reagendar, fechar comanda) aparecem como aviso.
 */
export function GestoraAgenda({ me }: { me: ShellMe }) {
  const hojeQ = useHoje(me.salonId)
  const hoje = 'value' in hojeQ.estado ? hojeQ.estado.value : null
  const [escolhido, setEscolhido] = React.useState<string | null>(null)
  const [profId, setProfId] = React.useState<string | null>(null)
  const dia = escolhido ?? hoje?.data ?? null
  const { consulta, estado } = useGrade(me.salonId, dia)
  const agoraMin = hoje && dia === hoje.data ? minutosAgora(hoje) : null

  return (
    <main data-slot="gestora-agenda" data-papel={me.papel} className="mx-auto flex w-full max-w-md flex-col px-4 pt-2 pb-32">
      <header className="mb-3 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.03em] text-ink">Agenda</h1>
          <p className="text-[13.5px] text-ink-2">{dia ? dataExtensa(dia) : ' '}</p>
        </div>
        <div className="flex items-center gap-2">
          {dia ? (
            <div className="flex gap-1.5">
              <button type="button" aria-label="Semana anterior" onClick={() => setEscolhido(somarDias(dia, -7))} className={cn('glass grid size-10 place-items-center rounded-full', focusRing)}>
                <ChevronLeftIcon className="size-4" aria-hidden="true" />
              </button>
              <button type="button" aria-label="Próxima semana" onClick={() => setEscolhido(somarDias(dia, 7))} className={cn('glass grid size-10 place-items-center rounded-full', focusRing)}>
                <ChevronRightIcon className="size-4" aria-hidden="true" />
              </button>
            </div>
          ) : null}
          <button
            type="button"
            aria-label="Adicionar"
            onClick={() => toast('Marcar horário: escolha o dia e a profissional')}
            className={cn(
              'grid size-10 place-items-center rounded-full bg-[#17181D] text-white shadow-lift transition-transform active:scale-95',
              focusRing,
            )}
          >
            <PlusIcon className="size-5" aria-hidden="true" strokeWidth={2.2} />
          </button>
        </div>
      </header>
      {dia && hoje ? <DiasDaSemana dia={dia} hoje={hoje.data} onEscolher={setEscolhido} /> : null}
      <ReadStateView
        state={dia ? estado : hojeQ.estado.status === 'error' ? hojeQ.estado : { status: 'loading' }}
        onRetry={() => void (dia ? consulta.refetch() : hojeQ.consulta.refetch())}
        errorTitle="Não foi possível carregar a agenda"
        errorDescription="Nada foi apagado. Confira a internet e tente de novo."
        rows={4}
        className="mt-4"
      >
        {(grade) => <Corpo key={grade.dataISO} grade={grade} me={me} agoraMin={agoraMin} profId={profId} onProf={setProfId} />}
      </ReadStateView>
    </main>
  )
}
