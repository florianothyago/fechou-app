'use client'

import * as React from 'react'
import { BotaoComando } from '@/features/agenda/components/botao-comando'
import { dataExtensa, diasDaSemana, plural, primeiroNome, semanaCurta, somarDias } from '@/features/shared/formato'
import { BanIcon, ChevronLeftIcon, ChevronRightIcon, PlusIcon, UserXIcon } from 'lucide-react'
import { toast } from 'sonner'

import { PillTag, ReadStateView, Sheet3, toastUndo, type PillTone } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/components/v3/avatar'
import { useDesfazerNaoVeio } from '@/features/agenda/hooks/use-comando-agenda'
import { minutosAgora } from '@/features/shared/formato'
import { useHoje } from '@/features/agenda/hooks/use-hoje'
import type { ShellMe } from '@/features/shell'
import { cn } from '@/lib/utils'
import { situacaoDe } from '@/features/agenda/agenda-model'
import { PainelMarcar, type PedidoDeMarcar, type ProfissionalRef } from '@/features/agenda/painel-marcar'
import { PainelRemarcar, type PedidoDeRemarcar } from '@/features/agenda/painel-remarcar'
import type { Grade, GradeAgendamento, GradeProfissional } from '@/features/agenda/api/grade-contract'
import { useGrade } from '@/features/agenda/hooks/use-grade'

/** Altura de uma hora na linha do tempo (lab `PX`). */
const PX_POR_HORA = 62
/** Menor espaço que vira "livre · encaixar" (lab: 45 min). */
const LIVRE_MIN = 45

const STATUS: Record<string, { texto: string; tom: PillTone; apagado?: boolean; cor: string }> = {
  agendado: { texto: 'Agendado', tom: 'neutral', cor: 'bg-ink/25' },
  confirmado: { texto: 'Confirmado', tom: 'info', cor: 'bg-purple' },
  em_atendimento: { texto: 'Em atendimento', tom: 'info', cor: 'bg-coral' },
  finalizado: { texto: 'Fechado', tom: 'ok', cor: 'bg-green' },
  cancelado: { texto: 'Cancelado', tom: 'bad', apagado: true, cor: 'bg-ink/25' },
  nao_compareceu: { texto: 'Não veio', tom: 'warn', apagado: true, cor: 'bg-amber' },
  bloqueio: { texto: 'Bloqueio', tom: 'neutral', apagado: true, cor: 'bg-ink/25' },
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
  const semana = diasDaSemana(dia)

  return (
    <div role="group" aria-label="Dias da semana" className="grid grid-cols-7 gap-1.5">
      {semana.map((d) => {
        const ativo = d === dia
        const isDom = semanaCurta(d) === 'Dom'
        return (
          <button
            key={d}
            type="button"
            aria-pressed={ativo}
            aria-label={`${dataExtensa(d)}${d === hoje ? ', hoje' : ''}`}
            onClick={() => onEscolher(d)}
            className={cn(
              'flex min-h-[62px] flex-col items-center justify-center gap-0.5 rounded-card px-1 text-caption transition-colors duration-200 ease-standard',
              ativo
                ? 'bg-ink text-white shadow-lift'
                : isDom
                  ? 'bg-tile/40 text-ink-3/60 ring-1 ring-inset ring-ink/5 opacity-60'
                  : 'bg-tile/80 text-ink-2 shadow-lift ring-1 ring-inset ring-ink/7',
              focusRing,
            )}
          >
            <span className={cn('text-micro', ativo ? 'text-white/80' : 'text-ink-3')}>{semanaCurta(d)}</span>
            <b className="text-title leading-none font-bold">{Number(d.slice(8, 10))}</b>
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
  onMarcar: (p: PedidoDeMarcar) => void
}

function LinhaDoTempo({ grade, prof, agoraMin, onAbrir, onMarcar }: LinhaDoTempoProps) {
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
          <span className="w-12 -translate-y-1/2 text-caption tabular-nums text-ink-2">{String(h0 + i).padStart(2, '0')}:00</span>
          <i className="mt-0 h-px flex-1 bg-hair" />
        </div>
      ))}
      <div className="absolute inset-y-0 right-0 left-12">
        {livres.map(([ini, fim]) => (
          <div
            key={`livre-${ini}`}
            data-slot="gm-livre"
            className="absolute inset-x-0 flex items-center rounded-[16px] bg-purple/[0.05] pl-3.5 pr-2.5 text-caption font-semibold text-purple-d shadow-[inset_0_0_0_1.5px_rgba(144,122,214,0.35)]"
            style={{ top: y(ini) + 2, height: y(fim) - y(ini) - 4 }}
          >
            <PlusIcon className="mr-1.5 size-3 shrink-0" aria-hidden="true" strokeWidth={2.4} />
            {fim - ini} min livres
          </div>
        ))}

        {prof.agendamentos.map((a) => {
          const st = statusDe(a.status)
          const altura = y(a.slotFim) - y(a.slotInicio) - 4
          const curto = altura < 52
          const isBloqueio = a.status === 'bloqueio'

          if (isBloqueio) {
            return (
              <div
                key={a.id}
                className="absolute inset-x-0 flex flex-col justify-center overflow-hidden rounded-[16px] px-3.5 py-1 text-left ring-1 ring-inset ring-ink/10 opacity-70"
                style={{
                  top: y(a.slotInicio) + 2,
                  height: altura,
                  background: 'repeating-linear-gradient(135deg, rgba(120,120,128,.08) 0 6px, rgba(120,120,128,.03) 6px 12px)',
                }}
              >
                <b className="block text-body-sm font-semibold text-ink/80">{a.cliente}</b>
                <span className="block text-caption text-ink-3">
                  {a.hora}–{hm(a.slotFim)}
                </span>
              </div>
            )
          }

          return (
            <button
              key={a.id}
              type="button"
              onClick={() => onAbrir(a)}
              aria-label={`${a.cliente}, ${a.hora} às ${hm(a.slotFim)}, ${a.servico}, ${st.texto}`}
              className={cn(
                'absolute inset-x-0 overflow-hidden rounded-[16px] bg-white text-left shadow-lift ring-1 ring-inset ring-ink/7 transition-transform active:scale-[.985]',
                st.apagado && 'opacity-55',
                curto ? 'flex items-center gap-2 px-3.5 py-1' : 'flex flex-col justify-center px-3.5 py-1.5',
                focusRing,
              )}
              style={{ top: y(a.slotInicio) + 2, height: altura }}
            >
              <i
                aria-hidden="true"
                className={cn('absolute left-[5px] top-[7px] bottom-[7px] w-[3px] rounded-[3px]', st.cor)}
              />
              <div className={cn('flex items-center justify-between gap-2', !curto && 'w-full')}>
                <b className="truncate text-body-sm font-semibold text-ink">{a.cliente}</b>
                {!curto ? (
                  <span className="inline-flex">
                    <PillTag tone={st.tom}>{st.texto}</PillTag>
                  </span>
                ) : null}
              </div>
              <span className={cn('block truncate text-caption text-ink-3', curto && 'ml-0 shrink-0')}>
                {a.hora}–{hm(a.slotFim)}
                {a.servico ? ` · ${[a.servico, ...a.adicionais].filter(Boolean).join(' + ')}` : ''}
              </span>
            </button>
          )
        })}

        {agoraMin !== null && agoraMin >= h0 * 60 && agoraMin <= h1 * 60 ? (
          <div
            data-slot="gm-agora"
            aria-label={`Agora, ${hm(agoraMin)}`}
            className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
            style={{ top: y(agoraMin) }}
          >
            <span className="absolute -left-12 -translate-y-1/2 rounded bg-background px-0.5 text-[10.5px] font-bold tabular-nums text-coral">
              {hm(agoraMin)}
            </span>
            <i className="-ml-1 size-2 rounded-full bg-coral ring-2 ring-coral/25" />
            <i className="h-0.5 flex-1 bg-coral" />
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
  onRemarcar,
}: {
  item: GradeAgendamento | null
  prof: GradeProfissional | null
  me: ShellMe
  onFechar: () => void
  onRemarcar: (item: GradeAgendamento) => void
}) {
  const [modo, setModo] = React.useState<ModoDaFolha>('detalhe')
  const scope = React.useMemo(() => ({ salonId: me.salonId, userId: me.id }), [me.salonId, me.id])
  const desfazer = useDesfazerNaoVeio(scope)
  const fechar = () => {
    setModo('detalhe')
    onFechar()
  }
  const st = item ? statusDe(item.status) : null
  const aberto = item ? item.status === 'agendado' || item.status === 'confirmado' : false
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
            <button type="button" onClick={() => setModo('detalhe')} className={cn('min-h-12 rounded-full bg-tile-2 px-4 text-body-lg font-semibold text-ink', focusRing)}>
              Voltar
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center gap-3">
              <Avatar nome={item.cliente} tamanho={48} />
              <div className="min-w-0 flex-1">
                <h3 className="text-title font-semibold text-ink">{item.cliente}</h3>
                <span className="text-label text-ink-3">
                  {item.hora}–{hm(item.slotFim)} · com {prof ? primeiroNome(prof.nome) : ''}
                </span>
              </div>
              <PillTag tone={st.tom}>{st.texto}</PillTag>
            </div>

            <div className="rounded-2xl bg-white p-3.5 shadow-lift ring-1 ring-inset ring-ink/7 space-y-2">
              <div className="flex justify-between text-body-lg">
                <span className="text-ink font-medium">{item.servico}</span>
              </div>
              {item.adicionais.length ? (
                <div className="flex justify-between text-body-lg">
                  <span className="text-ink font-medium">{item.adicionais.join(' + ')}</span>
                </div>
              ) : null}
            </div>

            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-2 gap-2">
                {item.clienteTelefone || item.telefone ? (
                  <a
                    href={`https://wa.me/55${(item.clienteTelefone || item.telefone || '').replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      'flex items-center justify-center min-h-11 rounded-full bg-tile-2 px-3 text-body-sm font-semibold text-ink transition-transform active:scale-95',
                      focusRing,
                    )}
                  >
                    WhatsApp
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    title="Telefone não informado na grade"
                    className={cn(
                      'min-h-11 rounded-full bg-tile-2 px-3 text-body-sm font-semibold text-ink opacity-40 cursor-not-allowed',
                      focusRing,
                    )}
                  >
                    WhatsApp
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onRemarcar(item)}
                  className={cn(
                    'min-h-11 rounded-full bg-tile-2 px-3 text-body-sm font-semibold text-ink transition-transform active:scale-95',
                    focusRing,
                  )}
                >
                  Reagendar
                </button>
              </div>

              {aberto ? (
                <div className="grid grid-cols-2 gap-2">
                  <BotaoComando
                    acao="no-show"
                    agendamentoId={item.id}
                    scope={scope}
                    rotulo="Não veio"
                    icone={<UserXIcon className="size-4" aria-hidden="true" />}
                    className="min-h-11 w-full bg-tile-2 text-ink"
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
                    className={cn('inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-tile-2 px-4 text-body-sm font-semibold text-red', focusRing)}
                  >
                    <BanIcon className="size-4" aria-hidden="true" />
                    Cancelar
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        )
      ) : null}
    </Sheet3>
  )
}

function Corpo({
  grade,
  me,
  hoje,
  agoraMin,
  profId,
  onProf,
  marcarAberto,
  onFecharMarcar,
}: {
  grade: Grade
  me: ShellMe
  hoje: string
  agoraMin: number | null
  profId: string | null
  onProf: (id: string) => void
  marcarAberto: boolean
  onFecharMarcar: () => void
}) {
  const [aberto, setAberto] = React.useState<{ id: string } | null>(null)
  const [remarcarItem, setRemarcarItem] = React.useState<GradeAgendamento | null>(null)
  const [pedidoMarcar, setPedidoMarcar] = React.useState<PedidoDeMarcar | null>(null)

  const prof = grade.profissionais.find((p) => p.profissionalId === profId) ?? grade.profissionais[0] ?? null
  if (!prof) {
    return <div className="rounded-tile bg-tile/90 p-6 text-center text-body text-ink-2 shadow-lift ring-1 ring-inset ring-ink/7">Nenhuma profissional cadastrada.</div>
  }
  const doDia = prof.agendamentos.filter(ocupa).length
  const selecionado = aberto ? (prof.agendamentos.find((a) => a.id === aberto.id) ?? null) : null
  const profissionaisRef: ProfissionalRef[] = grade.profissionais.map((p) => ({ id: p.profissionalId, nome: p.nome }))

  const pedidoRemarcar: PedidoDeRemarcar | null = remarcarItem
    ? {
        bloco: {
          id: remarcarItem.id,
          profissionalId: prof.profissionalId,
          inicio: remarcarItem.slotInicio,
          fim: remarcarItem.slotFim,
          cliente: remarcarItem.cliente,
          servico: remarcarItem.servico,
          adicionais: remarcarItem.adicionais,
          status: remarcarItem.status,
          situacao: situacaoDe(remarcarItem.status),
          observacoes: remarcarItem.observacoes ?? null,
          hora: remarcarItem.hora,
        },
        dataAtual: grade.dataISO,
        destino: null,
      }
    : null

  return (
    <>
      <div role="group" aria-label="Profissional" className="mt-3 flex gap-2">
        {grade.profissionais.map((p) => {
          const ativo = p.profissionalId === prof.profissionalId
          return (
            <button
              key={p.profissionalId}
              type="button"
              aria-pressed={ativo}
              onClick={() => onProf(p.profissionalId)}
              className={cn(
                'flex flex-1 items-center gap-2 rounded-full py-1.5 pr-2.5 pl-1.5 text-body-sm transition-all bg-tile shadow-lift ring-1 ring-inset ring-ink/7',
                ativo
                  ? 'font-semibold text-ink ring-2 ring-purple shadow-[0_8px_20px_-10px_rgba(144,122,214,0.6)]'
                  : 'font-medium text-ink-2 hover:text-ink',
                focusRing,
              )}
            >
              <Avatar nome={p.nome} tamanho={28} />
              <span>{primeiroNome(p.nome)}</span>
            </button>
          )
        })}
      </div>

      <div className="mt-3 flex items-center justify-between text-body-sm text-ink-2" data-slot="gm-resumo-dia">
        <b className="font-semibold text-ink">
          {doDia} {plural(doDia, 'atendimento', 'atendimentos')}
        </b>
        {' · '}
        {prof.nome}
      </div>

      <div className="mt-3">
        <LinhaDoTempo
          grade={grade}
          prof={prof}
          agoraMin={agoraMin}
          onAbrir={(a) => setAberto({ id: a.id })}
          onMarcar={(p) => setPedidoMarcar(p)}
        />
      </div>

      <FolhaDoAtendimento
        item={selecionado}
        prof={prof}
        me={me}
        onFechar={() => setAberto(null)}
        onRemarcar={(item) => {
          setAberto(null)
          setRemarcarItem(item)
        }}
      />

      <PainelRemarcar
        pedido={pedidoRemarcar}
        onClose={() => setRemarcarItem(null)}
        me={me}
        profissionais={profissionaisRef}
        hoje={hoje}
        agoraMin={agoraMin}
        modo="sheet"
      />

      <PainelMarcar
        open={marcarAberto || pedidoMarcar !== null}
        onClose={() => {
          onFecharMarcar()
          setPedidoMarcar(null)
        }}
        me={me}
        profissionais={profissionaisRef}
        pedido={pedidoMarcar ?? { profissionalId: prof.profissionalId, data: grade.dataISO, hora: null }}
        hoje={hoje}
        agoraMin={agoraMin}
        modo="sheet"
      />
    </>
  )
}

/**
 * Agenda da gestora no celular (lab `gm-02`): uma profissional por vez, dias da semana no alto, horários livres
 * para encaixar. Leitura: `GET /api/agenda-grid`.
 */
export function GestoraAgenda({ me }: { me: ShellMe }) {
  const hojeQ = useHoje(me.salonId)
  const hoje = 'value' in hojeQ.estado ? hojeQ.estado.value : null
  const [escolhido, setEscolhido] = React.useState<string | null>(null)
  const [profId, setProfId] = React.useState<string | null>(null)
  const [marcarAberto, setMarcarAberto] = React.useState(false)
  const dia = escolhido ?? hoje?.data ?? null
  const { consulta, estado } = useGrade(me.salonId, dia ?? '')
  const agoraMin = hoje && dia === hoje.data ? minutosAgora(hoje) : null

  return (
    <main data-slot="gestora-agenda" data-papel={me.papel} className="mx-auto flex w-full max-w-md flex-col px-4 pt-1 pb-32">
      <style>{`[data-slot="shell-top-bar"]{display:none!important}`}</style>
      <header className="mb-3 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-[28px] leading-tight font-bold tracking-[-0.03em] text-ink">Agenda</h1>
          <p className="text-body text-ink-3">{dia ? dataExtensa(dia) : ' '}</p>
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
            onClick={() => setMarcarAberto(true)}
            className={cn(
              'grid size-10 place-items-center rounded-full bg-[#17181D] text-white shadow-lift transition-transform active:scale-95',
              focusRing,
            )}
          >
            <PlusIcon className="size-5" aria-hidden="true" strokeWidth={2.4} />
          </button>
        </div>
      </header>
      {dia ? <DiasDaSemana dia={dia} hoje={hoje?.data ?? ''} onEscolher={setEscolhido} /> : null}
      <ReadStateView
        state={dia ? estado : hojeQ.estado.status === 'error' ? hojeQ.estado : { status: 'loading' }}
        onRetry={() => void (dia ? consulta.refetch() : hojeQ.consulta.refetch())}
        errorTitle="Não foi possível carregar a agenda"
        errorDescription="Nada foi apagado. Confira a internet e tente de novo."
        rows={4}
        className="mt-3"
      >
        {(grade) => (
          <Corpo
            key={grade.dataISO}
            grade={grade}
            me={me}
            hoje={hoje?.data ?? ''}
            agoraMin={agoraMin}
            profId={profId}
            onProf={setProfId}
            marcarAberto={marcarAberto}
            onFecharMarcar={() => setMarcarAberto(false)}
          />
        )}
      </ReadStateView>
    </main>
  )
}
