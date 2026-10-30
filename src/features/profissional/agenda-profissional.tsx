'use client'

import * as React from 'react'
import { BanIcon, ChevronLeftIcon, ChevronRightIcon, PlusIcon, UserXIcon } from 'lucide-react'
import { toast } from 'sonner'

import { PillTag, ReadStateView, Sheet3, toastUndo } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import type { AtendimentoDaProfissional } from '@/features/agenda/agenda-contract'
import { PX_POR_HORA, faixasLivresDe, faixasLivresLocais, duracaoCurta, faixaTexto, hm, paraMinutos, podeRemarcar, situacaoDe, type BlocoDoDia, type FaixaLivre } from '@/features/agenda/agenda-model'
import { useDesfazerBloqueio } from '@/features/agenda/comandos-balcao'
import { PainelMarcar, type PedidoDeMarcar } from '@/features/agenda/painel-marcar'
import { useBalcao, useDiaDaProfissional, useSessaoDaAgenda } from '@/features/agenda/use-agenda-dados'
import { Avatar } from '@/features/inicio/avatar'
import { BotaoComando, useDesfazerNaoVeio } from '@/features/inicio/comandos-agenda'
import { dataExtensa, diasDaSemana, minutosAgora, plural, primeiroNome, semanaCurta, somarDias } from '@/features/inicio/hoje-model'
import { toReadState } from '@/features/shared/query'
import { useShellMe, type ShellMe } from '@/features/shell/shell-session'
import { cn } from '@/lib/utils'
import { BloquearHorario } from './bloquear-horario'

const DURACAO_PADRAO_MIN = 30

function paraBloco(a: AtendimentoDaProfissional, profissionalId: string): BlocoDoDia {
  const inicio = paraMinutos(a.horario)
  return {
    id: a.id,
    profissionalId,
    inicio,
    fim: inicio + (a.duracaoMinutos ?? DURACAO_PADRAO_MIN),
    cliente: a.cliente,
    servico: a.servico,
    adicionais: a.adicionais.map((x) => x.nome),
    status: a.status,
    situacao: situacaoDe(a.status),
    observacoes: a.observacoes ?? null,
    hora: a.horario,
  }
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
            className={cn('flex min-h-[62px] flex-col items-center justify-center gap-0.5 rounded-[18px] px-1 text-[11.5px] transition-colors duration-200 ease-standard', ativo ? 'bg-ink text-white' : 'bg-tile/70 text-ink-2 shadow-lift ring-1 ring-inset ring-ink/7', focusRing)}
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

function LinhaDoTempo({ blocos, livres, agoraMin, onAbrir, onEncaixar }: { blocos: BlocoDoDia[]; livres: FaixaLivre[]; agoraMin: number | null; onAbrir: (b: BlocoDoDia) => void; onEncaixar: (f: FaixaLivre) => void }) {
  const inicios = [...blocos.map((b) => b.inicio), ...livres.map((l) => l.inicio), ...(agoraMin !== null ? [agoraMin] : [])]
  const fins = [...blocos.map((b) => b.fim), ...livres.map((l) => l.fim)]
  const h0 = Math.floor(Math.min(8 * 60, ...inicios) / 60)
  const h1 = Math.ceil(Math.max(18 * 60, ...fins) / 60)
  const y = (min: number) => ((min - h0 * 60) / 60) * PX_POR_HORA
  return (
    <div data-slot="pro-linha-do-tempo" className="relative" style={{ height: (h1 - h0) * PX_POR_HORA }}>
      {Array.from({ length: h1 - h0 + 1 }, (_, i) => (
        <div key={i} aria-hidden="true" className="absolute inset-x-0 flex items-start" style={{ top: i * PX_POR_HORA }}>
          <span className="w-12 -translate-y-1/2 text-[11.5px] tabular-nums text-ink-2">{String(h0 + i).padStart(2, '0')}:00</span>
          <i className="flex-1 h-px bg-hair" />
        </div>
      ))}
      <div className="absolute inset-y-0 right-0 left-12">
        {livres.map((f) => (
          <button
            key={`livre-${f.inicio}`}
            type="button"
            data-slot="pro-livre"
            onClick={() => onEncaixar(f)}
            aria-label={`Livre das ${hm(f.inicio)} às ${hm(f.fim)}. Encaixar.`}
            className={cn('absolute inset-x-0 flex items-center rounded-[16px] border-[1.5px] border-dashed border-purple/35 bg-purple/5 px-3 text-[12.5px] font-semibold text-purple-d', focusRing)}
            style={{ top: y(f.inicio) + 2, height: y(f.fim) - y(f.inicio) - 4 }}
          >
            <PlusIcon className="mr-1 size-3 shrink-0" aria-hidden="true" />
            {duracaoCurta(f.fim - f.inicio)} livres · encaixar
          </button>
        ))}
        {blocos.map((b) => {
          const altura = y(b.fim) - y(b.inicio) - 4
          const curto = altura < 52
          const bloqueado = b.situacao === 'bloqueado'
          const apagado = b.situacao === 'cancelado' || b.situacao === 'nao_compareceu'
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => onAbrir(b)}
              aria-label={`${bloqueado ? 'Horário bloqueado' : b.cliente}, ${faixaTexto(b.inicio, b.fim)}${bloqueado ? '' : `, ${b.servico}`}`}
              className={cn(
                'absolute inset-x-0 overflow-hidden rounded-[16px] px-3 text-left shadow-lift ring-1 ring-inset ring-ink/7',
                bloqueado ? 'bg-tile-2' : 'bg-tile',
                apagado && 'opacity-55 [&_b]:line-through',
                curto ? 'flex items-center gap-2 py-1' : 'py-2',
                focusRing,
              )}
              style={{ top: y(b.inicio) + 2, height: altura }}
            >
              <b className="block truncate text-[14px] font-semibold text-ink">{bloqueado ? (b.observacoes && b.observacoes !== 'Bloqueio de Horario' ? b.observacoes : 'Bloqueado') : b.cliente}</b>
              <span className={cn('block truncate text-[12px] text-ink-2', curto && 'ml-auto shrink-0')}>
                {faixaTexto(b.inicio, b.fim)}
                {curto || bloqueado ? '' : ` · ${[b.servico, ...b.adicionais].join(' + ')}`}
              </span>
            </button>
          )
        })}
        {agoraMin !== null && agoraMin >= h0 * 60 && agoraMin <= h1 * 60 ? (
          <div data-slot="pro-agora" aria-label={`Agora, ${hm(agoraMin)}`} className="pointer-events-none absolute inset-x-0 z-10 flex items-center" style={{ top: y(agoraMin) }}>
            <i className="-ml-1 size-2.5 rounded-full bg-coral" />
            <i className="h-px flex-1 bg-coral" />
          </div>
        ) : null}
      </div>
    </div>
  )
}

function FolhaDoAtendimento({ bloco, me, ehHoje, onClose }: { bloco: BlocoDoDia | null; me: ShellMe; ehHoje: boolean; onClose: () => void }) {
  const scope = React.useMemo(() => ({ salonId: me.salonId, userId: me.id }), [me.salonId, me.id])
  const desfazerNaoVeio = useDesfazerNaoVeio(scope)
  const liberar = useDesfazerBloqueio(scope)
  const primeiro = bloco ? primeiroNome(bloco.cliente) : ''
  const aberto = bloco ? podeRemarcar(bloco.status) : false
  return (
    <Sheet3
      open={bloco !== null}
      onOpenChange={(a) => !a && onClose()}
      title={bloco ? (bloco.situacao === 'bloqueado' ? 'Horário bloqueado' : bloco.cliente) : 'Atendimento'}
      description={bloco ? `${faixaTexto(bloco.inicio, bloco.fim)}${bloco.situacao === 'bloqueado' ? '' : ` · ${[bloco.servico, ...bloco.adicionais].join(' + ')}`}` : undefined}
    >
      {bloco ? (
        bloco.situacao === 'bloqueado' ? (
          <button
            type="button"
            onClick={async () => {
              const ok = await liberar(bloco.id)
              toast(ok ? 'Horário liberado.' : 'Não foi possível liberar agora. A agenda continua como estava.')
              if (ok) onClose()
            }}
            className={cn('min-h-12 w-full rounded-full bg-tile-2 px-4 text-[14px] font-semibold text-ink', focusRing)}
          >
            Liberar horário
          </button>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <Avatar nome={bloco.cliente} tamanho={48} />
              <PillTag tone={bloco.situacao === 'finalizado' ? 'ok' : bloco.situacao === 'em_atendimento' ? 'info' : bloco.situacao === 'nao_compareceu' ? 'warn' : 'neutral'}>
                {bloco.situacao === 'finalizado' ? 'Fechado' : bloco.situacao === 'em_atendimento' ? 'Em atendimento' : bloco.situacao === 'nao_compareceu' ? 'Não veio' : bloco.situacao === 'cancelado' ? 'Cancelado' : 'Agendado'}
              </PillTag>
            </div>
            {bloco.observacoes ? <p className="rounded-tile bg-tile-2 p-3 text-[13px] text-ink-2">{bloco.observacoes}</p> : null}
            {aberto && ehHoje ? (
              <BotaoComando
                acao="no-show"
                agendamentoId={bloco.id}
                scope={scope}
                rotulo="Não compareceu"
                icone={<UserXIcon className="size-4" aria-hidden="true" />}
                className="min-h-12 w-full bg-tile-2 text-ink"
                aoConfirmar={() => {
                  // Desfazer "não veio" é só da gestora (API-CONTRACTS): para a profissional o aviso não oferece Desfazer.
                  const m = `${primeiro} marcada como não compareceu`
                  if (me.papel === 'gestor') toastUndo(m, () => void desfazerNaoVeio(bloco.id))
                  else toast(m)
                  onClose()
                }}
              />
            ) : null}
            {aberto && !ehHoje ? (
              <p className="flex items-center gap-2 text-[12.5px] text-ink-2">
                <BanIcon className="size-4 shrink-0" aria-hidden="true" />
                Chegou, começar e não compareceu aparecem no dia do atendimento.
              </p>
            ) : null}
          </div>
        )
      ) : null}
    </Sheet3>
  )
}

function Corpo({ me, profissionalId, dia, hoje }: { me: ShellMe; profissionalId: string; dia: string; hoje: string | null }) {
  const diaQ = useDiaDaProfissional(me.salonId, dia)
  const hojeQ = useBalcao(me.salonId, null)
  // Hoje usa a mesma consulta do Início (sem `data`): uma só leitura para os dois.
  const balcaoQ = useBalcao(me.salonId, dia === hoje ? null : dia)
  const hojeBalcao = 'value' in hojeQ.estado ? hojeQ.estado.value : null
  const balcao = 'value' in balcaoQ.estado ? balcaoQ.estado.value : null
  const agoraMin = hojeBalcao ? minutosAgora(hojeBalcao) : null
  const ehHoje = dia === hoje
  const [aberto, setAberto] = React.useState<string | null>(null)
  const [marcar, setMarcar] = React.useState<PedidoDeMarcar | null>(null)
  const [bloquear, setBloquear] = React.useState(false)

  return (
    <ReadStateView state={diaQ.estado} onRetry={() => void diaQ.consulta.refetch()} errorTitle="Não foi possível carregar sua agenda" errorDescription="Nada foi apagado. Confira a internet e tente de novo." rows={4} className="mt-4">
      {(d) => {
        const blocos = d.agendamentos.map((a) => paraBloco(a, profissionalId))
        const ocupa = blocos.filter((b) => b.situacao !== 'cancelado' && b.situacao !== 'nao_compareceu' && b.situacao !== 'bloqueado').length
        const livres = balcao ? faixasLivresDe(balcao.lacunas, profissionalId, dia) : faixasLivresLocais(blocos, profissionalId, 8 * 60, 18 * 60, ehHoje && agoraMin !== null ? agoraMin : 0)
        const selecionado = blocos.find((b) => b.id === aberto) ?? null
        return (
          <>
            <p className="mt-3 text-[13px] text-ink-2" data-slot="pro-resumo-dia">
              <b className="font-semibold text-ink">
                {ocupa} {plural(ocupa, 'atendimento', 'atendimentos')}
              </b>{' '}
              · {dataExtensa(dia)}
            </p>
            <div className="mt-3">
              <LinhaDoTempo
                blocos={blocos}
                livres={livres}
                agoraMin={ehHoje ? agoraMin : null}
                onAbrir={(b) => setAberto(b.id)}
                onEncaixar={(f) => setMarcar({ profissionalId, data: dia, hora: hm(f.inicio), faixaMin: f.fim - f.inicio, rotulo: `encaixe às ${hm(f.inicio)}` })}
              />
            </div>
            <button type="button" onClick={() => setBloquear(true)} disabled={!ehHoje} className={cn('mt-4 min-h-11 w-full rounded-full bg-tile-2 px-4 text-[13.5px] font-semibold text-ink disabled:opacity-50', focusRing)}>
              Bloquear horário
            </button>
            <FolhaDoAtendimento bloco={selecionado} me={me} ehHoje={ehHoje} onClose={() => setAberto(null)} />
            <PainelMarcar open={marcar !== null} onClose={() => setMarcar(null)} me={me} profissionais={[{ id: profissionalId, nome: me.nome }]} pedido={marcar} hoje={hoje ?? dia} agoraMin={agoraMin} modo="sheet" />
            <BloquearHorario open={bloquear} onClose={() => setBloquear(false)} me={me} profissionalId={profissionalId} balcao={hojeBalcao} agoraMin={agoraMin} />
          </>
        )
      }}
    </ReadStateView>
  )
}

function AgendaDaProfissional({ me }: { me: ShellMe }) {
  const sessao = useSessaoDaAgenda()
  const hojeQ = useBalcao(me.salonId, null)
  const hoje = 'value' in hojeQ.estado ? hojeQ.estado.value.data : null
  const [escolhido, setEscolhido] = React.useState<string | null>(null)
  const [marcarAvulso, setMarcarAvulso] = React.useState<PedidoDeMarcar | null>(null)
  const dia = escolhido ?? hoje
  const profissionalId = sessao.data?.profissionalId ?? null
  const agoraMin = 'value' in hojeQ.estado ? minutosAgora(hojeQ.estado.value) : null

  return (
    <main data-slot="pro-agenda" className="mx-auto flex w-full max-w-md flex-col px-4 pt-2 pb-32">
      <header className="mb-3 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.03em] text-ink">Agenda</h1>
          <p className="text-[13.5px] text-ink-2">{dia ? dataExtensa(dia) : ' '}</p>
        </div>
        {dia ? (
          <div className="flex gap-2">
            <button type="button" aria-label="Semana anterior" onClick={() => setEscolhido(somarDias(dia, -7))} className={cn('glass grid size-11 place-items-center rounded-full', focusRing)}>
              <ChevronLeftIcon className="size-5" aria-hidden="true" />
            </button>
            <button type="button" aria-label="Próxima semana" onClick={() => setEscolhido(somarDias(dia, 7))} className={cn('glass grid size-11 place-items-center rounded-full', focusRing)}>
              <ChevronRightIcon className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Marcar horário"
              disabled={!profissionalId}
              onClick={() => setMarcarAvulso({ profissionalId, data: dia, hora: null })}
              className={cn('grid size-11 place-items-center rounded-full bg-ink text-white disabled:opacity-50', focusRing)}
            >
              <PlusIcon className="size-5" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </header>
      {dia && hoje ? <DiasDaSemana dia={dia} hoje={hoje} onEscolher={setEscolhido} /> : null}
      {dia && profissionalId ? (
        <Corpo key={dia} me={me} profissionalId={profissionalId} dia={dia} hoje={hoje} />
      ) : (
        <ReadStateView state={hojeQ.estado.status === 'error' ? hojeQ.estado : sessao.isError ? toReadState(sessao) : { status: 'loading' }} onRetry={() => { void hojeQ.consulta.refetch(); void sessao.refetch() }} errorTitle="Não foi possível carregar sua agenda" rows={4} className="mt-4">
          {() => null}
        </ReadStateView>
      )}
      {profissionalId ? <PainelMarcar open={marcarAvulso !== null} onClose={() => setMarcarAvulso(null)} me={me} profissionais={[{ id: profissionalId, nome: me.nome }]} pedido={marcarAvulso} hoje={hoje ?? dia ?? ''} agoraMin={agoraMin} modo="sheet" /> : null}
    </main>
  )
}

/** Agenda da profissional (lab `pro-08`): só a dela, dia a dia, com encaixe nos livres, não compareceu e bloquear. */
export function AgendaProfissionalPage() {
  const sessao = useShellMe()
  return (
    <ReadStateView state={toReadState(sessao)} onRetry={() => void sessao.refetch()} errorTitle="Não foi possível abrir a agenda" rows={3} className="mx-auto mt-10 max-w-md">
      {(me) => <AgendaDaProfissional me={me} />}
    </ReadStateView>
  )
}
