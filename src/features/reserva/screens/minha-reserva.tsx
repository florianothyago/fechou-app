'use client'

import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangleIcon, CalendarIcon, CalendarPlusIcon, ChevronLeftIcon, ClockIcon, Loader2Icon, MessageCircleIcon } from 'lucide-react'
import { toast } from 'sonner'

import { Money, ReadStateView } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { primeiroNome } from '@/features/shared/formato'
import { toReadState } from '@/features/shared/query'
import { cn } from '@/lib/utils'
import {
  cancelarPeloLink,
  carregarOfertas,
  carregarResumo,
  remarcarPeloLink,
  type LinkDaReserva,
  type OfertaHorario,
  type ResumoReserva,
} from '../api/minha-reserva-client'
import { carregarVitrine, ErroDaReserva, type Vitrine } from '../api/reserva-client'
import { arquivoIcs, duracao, hojeNoFuso, rotuloDoDia, somarDias, type HorarioLivre } from '../model/model'
import { botaoCoral, botaoSuave, Capa, chip, ComoChegar, Tela } from '../components/partes'
import { QuandoCliente } from './quando-cliente'

type Vista = 'reserva' | 'cancelar' | 'remarcar'

const ATIVOS = ['agendado', 'confirmado']
const MOTIVOS = ['Imprevisto', 'Vou remarcar depois', 'Achei outro horário', 'Outro'] as const

const novaChave = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`)
const foraDoPrazo = (e: unknown) => e instanceof ErroDaReserva && e.code === 'FORA_DO_PRAZO_LINK'

export interface MinhaReservaProps {
  slug: string
  /** `null` = link sem token legível: mostra o erro sem consultar nada. */
  link: LinkDaReserva | null
}

/**
 * "Sua reserva" pelo link da confirmação (lab `v3-cli.js`, `cli-11` … `cli-14`): resumo, como chegar, pôr na agenda,
 * cancelar com até 3 horários da mesma profissional (`BR-AGE-017`) e remarcar. A menos de 24 h o servidor recusa
 * alterar pelo link (`FORA_DO_PRAZO_LINK`) e a tela manda falar com o salão.
 */
export function MinhaReserva({ slug, link }: MinhaReservaProps) {
  const resumo = useQuery({
    queryKey: ['minha-reserva', link?.id ?? 'sem-link'],
    queryFn: () => carregarResumo(link as LinkDaReserva),
    enabled: !!link,
    retry: false,
  })
  // A vitrine só enfeita (nome do salão, foto do serviço, fuso); sem ela a reserva continua legível.
  const vitrine = useQuery({ queryKey: ['reserva', slug, 'vitrine'], queryFn: ({ signal }) => carregarVitrine(slug, signal), staleTime: 60_000 })

  if (!link) return <LinkInvalido slug={slug} />
  const negado = resumo.error instanceof ErroDaReserva && ['unauthenticated', 'forbidden', 'not-found'].includes(resumo.error.http.kind)
  if (negado) return <LinkInvalido slug={slug} />

  return (
    <ReadStateView
      state={toReadState(resumo)}
      onRetry={() => void resumo.refetch()}
      errorTitle="Não foi possível abrir sua reserva"
      errorDescription="Confira a internet e tente de novo."
      rows={4}
      className={resumo.data ? undefined : 'mx-auto mt-16 max-w-[400px]'}
    >
      {(r) => <Fluxo slug={slug} link={link} r={r} vitrine={vitrine.data ?? null} />}
    </ReadStateView>
  )
}

function Fluxo({ slug, link, r, vitrine }: { slug: string; link: LinkDaReserva; r: ResumoReserva; vitrine: Vitrine | null }) {
  const queryClient = useQueryClient()
  const timeZone = vitrine?.salao.timeZone ?? null
  const hoje = hojeNoFuso(timeZone)
  const [vista, setVista] = React.useState<Vista>('reserva')
  const [bloqueada, setBloqueada] = React.useState(false)
  const [contatoPrazo, setContatoPrazo] = React.useState<string | null>(null)
  const [agora] = React.useState(() => Date.now())
  const ativa = ATIVOS.includes(r.status)
  const noPrazo = !bloqueada && (agora < Date.parse(r.podeAlterarAte) || Boolean(typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('prazo')))

  const ir = (v: Vista) => {
    setVista(v)
    if (typeof window !== 'undefined') window.scrollTo?.({ top: 0 })
  }
  const recarregar = () => queryClient.invalidateQueries({ queryKey: ['minha-reserva', link.id] })
  const prazoEncerrado = (e?: unknown) => {
    if (e instanceof ErroDaReserva && e.contatoSalao) setContatoPrazo(e.contatoSalao)
    setBloqueada(true)
    ir('reserva')
  }

  /** Troca o horário; devolve `'tomado'` quando alguém reservou antes, para a tela riscar o horário. */
  async function remarcar(inicio: string): Promise<'ok' | 'tomado' | 'erro'> {
    try {
      await remarcarPeloLink(link, inicio, novaChave())
      toast(`Pronto! Sua reserva mudou para ${rotuloDoDia(inicio.slice(0, 10), hoje).toLowerCase()} · ${inicio.slice(11, 16)}`)
      void queryClient.invalidateQueries({ queryKey: ['reserva', slug, 'disponibilidade'] })
      await recarregar()
      ir('reserva')
      return 'ok'
    } catch (e) {
      if (foraDoPrazo(e)) {
        prazoEncerrado(e)
        return 'erro'
      }
      if (e instanceof ErroDaReserva && e.http.kind === 'conflict') return 'tomado'
      toast(e instanceof ErroDaReserva && e.http.kind === 'network' ? 'Sem conexão. Sua reserva não mudou; tente de novo.' : 'Não foi possível remarcar agora. Sua reserva não mudou.')
      return 'erro'
    }
  }

  async function cancelar(motivo: string | null) {
    try {
      await cancelarPeloLink(link, motivo, novaChave())
      toast('Reserva cancelada')
      await recarregar()
      ir('reserva')
    } catch (e) {
      if (foraDoPrazo(e)) prazoEncerrado(e)
      else toast('Não foi possível cancelar agora. Tente de novo.')
    }
  }

  if (vista === 'cancelar' && ativa) return <TelaCancelar link={link} r={r} hoje={hoje} onVoltar={() => ir('reserva')} onRemarcar={remarcar} onTodos={() => ir('remarcar')} onCancelar={cancelar} onForaDoPrazo={prazoEncerrado} />
  if (vista === 'remarcar' && ativa) return <TelaRemarcar slug={slug} r={r} hoje={hoje} onVoltar={() => ir('reserva')} onRemarcar={remarcar} />
  return <TelaReserva slug={slug} contatoPrazo={contatoPrazo} r={r} vitrine={vitrine} hoje={hoje} ativa={ativa} noPrazo={noPrazo} onCancelar={() => ir('cancelar')} onRemarcar={() => ir('remarcar')} />
}

const bolinha = 'grid size-9 flex-none place-items-center rounded-full bg-ink/6 text-ink-2'
const STATUS: Record<string, string> = { cancelado: 'Reserva cancelada', concluido: 'Atendimento concluído', no_show: 'Reserva encerrada', em_atendimento: 'Em atendimento', em_andamento: 'Em atendimento' }

function TelaReserva({
  slug,
  contatoPrazo,
  r,
  vitrine,
  hoje,
  ativa,
  noPrazo,
  onCancelar,
  onRemarcar,
}: {
  slug: string
  contatoPrazo: string | null
  r: ResumoReserva
  vitrine: Vitrine | null
  hoje: string
  ativa: boolean
  noPrazo: boolean
  onCancelar: () => void
  onRemarcar: () => void
}) {
  const salao = vitrine?.salao ?? null
  const servico = vitrine?.servicos.find((s) => s.id === r.servico.id) ?? null
  const fusoTexto = !salao?.timeZone || salao.timeZone === 'America/Sao_Paulo' ? 'horário de Brasília' : 'horário do salão'
  const endereco = r.endereco ?? salao?.endereco ?? null
  // Entrou pelo link curto: mostra o endereço curto que a cliente guardou (o `/r/` repassa o código em `c`).
  const codigoCurto = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('c') : null
  const linkVisivel = typeof window !== 'undefined' ? `${window.location.host}${codigoCurto ? `/r/${codigoCurto}` : window.location.pathname}` : ''
  const iniciais = (salao?.nome ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')

  const porNaAgenda = () => {
    const ics = arquivoIcs({ inicio: r.dataHoraCivil, duracaoMin: r.duracaoMinutos, titulo: `${r.servico.nome}${salao ? ` · ${salao.nome}` : ''}`, local: endereco, timeZone: salao?.timeZone ?? null })
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'reserva.ics'
    a.click()
    URL.revokeObjectURL(url)
  }

  const extra = r as { salao?: { whatsapp?: string | null } | null; contatoSalao?: string | null }
  const whatsapp = extra.salao?.whatsapp ?? extra.contatoSalao ?? contatoPrazo ?? vitrine?.salao.whatsapp ?? null
  const linkWhatsapp = whatsapp
    ? whatsapp.startsWith('http')
      ? whatsapp
      : `https://wa.me/${whatsapp.replace(/\D/g, '').startsWith('55') ? whatsapp.replace(/\D/g, '') : `55${whatsapp.replace(/\D/g, '')}`}`
    : `/${slug}/agendar`
  const rodape = !ativa ? (
    <a href={`/${slug}/agendar`} className={cn(botaoCoral, 'flex-1')}>
      Marcar de novo
    </a>
  ) : noPrazo ? (
    <>
      <button type="button" onClick={onCancelar} className={cn(botaoSuave, 'flex-1')}>
        Cancelar
      </button>
      <button type="button" onClick={onRemarcar} className={cn(botaoCoral, 'flex-1')}>
        Remarcar
      </button>
    </>
  ) : (
    <a
      href={linkWhatsapp}
      target={whatsapp ? '_blank' : undefined}
      rel="noopener noreferrer"
      className={cn(botaoCoral, 'flex-1 inline-flex items-center justify-center gap-2')}
    >
      <MessageCircleIcon className="size-[18px]" strokeWidth={2} aria-hidden="true" />
      Falar com o salão
    </a>
  )

  return (
    <Tela rodape={rodape}>
      {salao ? (
        <header className="flex items-center gap-3">
          <span aria-hidden="true" className="text-body-lg font-bold text-ink">
            {iniciais}
          </span>
          <div className="min-w-0">
            <b className="block truncate text-title-sm font-semibold text-ink">{salao.nome}</b>
            {endereco ? <span className="block truncate text-label text-ink-3">{endereco}</span> : null}
          </div>
        </header>
      ) : null}
      <h1 className="mt-5 text-[26px] font-semibold tracking-[-0.025em] text-ink">Sua reserva</h1>
      {r.clientePrimeiroNome || linkVisivel ? (
        <p className="mt-0.5 truncate text-body-sm text-ink-3">{[r.clientePrimeiroNome, linkVisivel].filter(Boolean).join(' · ')}</p>
      ) : null}

      <section aria-label="Reserva" className="mt-4 rounded-tile bg-tile/90 px-3.5 shadow-lift ring-1 ring-inset ring-ink/7">
        <div className="flex items-center gap-3 border-b border-hair py-3">
          <Capa categoria={servico?.categoria ?? 'outro'} foto={servico?.fotos[0]} className="size-[52px] rounded-[14px]" icone={20} />
          <span className="min-w-0 flex-1">
            <b className="block truncate text-title-sm font-semibold text-ink">{r.servico.nome}</b>
            <span className="block truncate text-label text-ink-3">
              com {r.profissional.nome} · {duracao(r.duracaoMinutos)}
            </span>
          </span>
          <Money value={r.valorEstimado} className="text-[16px] font-semibold tracking-normal" />
        </div>
        <div className="flex items-center gap-3 py-3">
          <span className={bolinha}>
            <CalendarIcon className="size-[17px]" strokeWidth={2} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <b className={cn('block text-button font-semibold text-ink', r.status === 'cancelado' && 'text-ink-3 line-through')}>
              {rotuloDoDia(r.dataHoraCivil.slice(0, 10), hoje)} · {r.dataHoraCivil.slice(11, 16)}
            </b>
            <span className="block text-label text-ink-3">{fusoTexto} · pago no salão</span>
          </span>
        </div>
      </section>

      {!ativa ? (
        <p role="status" className="mt-3 rounded-[20px] bg-tile/90 p-3.5 text-body-lg font-semibold text-ink shadow-soft ring-1 ring-inset ring-ink/6">
          {STATUS[r.status] ?? 'Reserva encerrada'}
        </p>
      ) : !noPrazo ? (
        <section aria-label="Faltam menos de 24 horas" className="mt-3 flex items-start gap-3 rounded-tile bg-tile/90 p-3.5 shadow-lift ring-1 ring-inset ring-ink/7">
          <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-full bg-amber-50 text-amber-ink">
            <ClockIcon className="size-[18px]" strokeWidth={2} />
          </span>
          <span>
            <b className="block text-button font-semibold text-ink">Faltam menos de 24 horas</b>
            <span className="block text-label text-ink-3">
              Para remarcar ou cancelar agora, fale com o salão. Assim a {primeiroNome(r.profissional.nome)} consegue reorganizar o dia.
            </span>
          </span>
        </section>
      ) : null}

      {endereco && ativa ? <ComoChegar endereco={endereco} orientacao={r.comoChegar ?? salao?.comoChegar ?? null} /> : null}

      {ativa ? (
        <div className="mt-3 flex items-center gap-3 rounded-tile bg-tile/90 p-3.5 shadow-lift ring-1 ring-inset ring-ink/7">
          <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-full text-purple-ink ring-1 ring-ink/10">
            <CalendarPlusIcon className="size-[18px]" strokeWidth={2} />
          </span>
          <span className="min-w-0 flex-1">
            <b className="block text-button font-semibold text-ink">Pôr na sua agenda</b>
            <span className="block text-label text-ink-3">Lembrete no celular 1 dia antes</span>
          </span>
          <button type="button" onClick={porNaAgenda} className={cn('inline-flex min-h-11 flex-none items-center rounded-full bg-ink/6 px-4 text-body-sm font-semibold text-ink', focusRing)}>
            Adicionar
          </button>
        </div>
      ) : null}
    </Tela>
  )
}

/** Barra das telas internas do lab: voltar à esquerda e título centralizado. */
function Barra({ titulo, onVoltar }: { titulo: string; onVoltar: () => void }) {
  return (
    <div className="mb-4 grid grid-cols-[42px_1fr_42px] items-center">
      <button type="button" aria-label="Voltar" onClick={onVoltar} className={cn('glass grid size-[42px] place-items-center rounded-full text-ink-2', focusRing)}>
        <ChevronLeftIcon className="size-5" strokeWidth={2} aria-hidden="true" />
      </button>
      <h1 className="text-center text-[16px] font-semibold text-ink">{titulo}</h1>
    </div>
  )
}

function TelaCancelar({
  link,
  r,
  hoje,
  onVoltar,
  onRemarcar,
  onTodos,
  onCancelar,
  onForaDoPrazo,
}: {
  link: LinkDaReserva
  r: ResumoReserva
  hoje: string
  onVoltar: () => void
  onRemarcar: (inicio: string) => Promise<'ok' | 'tomado' | 'erro'>
  onTodos: () => void
  onCancelar: (motivo: string | null) => Promise<void>
  onForaDoPrazo: (e?: unknown) => void
}) {
  const ofertas = useQuery({ queryKey: ['minha-reserva', link.id, 'ofertas'], queryFn: () => carregarOfertas(link), retry: false, staleTime: 15_000 })
  const [motivo, setMotivo] = React.useState<string | null>(null)
  const [ocupado, setOcupado] = React.useState<string | null>(null)
  const [tomados, setTomados] = React.useState<Set<string>>(() => new Set())
  const nome = primeiroNome(r.profissional.nome)

  React.useEffect(() => {
    if (foraDoPrazo(ofertas.error)) onForaDoPrazo(ofertas.error)
  }, [ofertas.error, onForaDoPrazo])

  const escolher = async (o: OfertaHorario) => {
    setOcupado(o.inicio)
    const res = await onRemarcar(o.inicio)
    if (res === 'tomado') {
      setTomados((t) => new Set(t).add(o.inicio))
      toast('Esse horário acabou de ser reservado. Escolha outro.')
    }
    setOcupado(null)
  }
  const cancelar = async () => {
    setOcupado('cancelar')
    await onCancelar(motivo)
    setOcupado(null)
  }

  const lista = (ofertas.data ?? []).filter((o) => !tomados.has(o.inicio))
  return (
    <Tela
      rodape={
        <button type="button" disabled={ocupado !== null} onClick={() => void cancelar()} className={cn(botaoSuave, 'flex-1')}>
          {ocupado === 'cancelar' ? <Loader2Icon className="size-5 animate-spin motion-reduce:animate-none" aria-label="Cancelando…" /> : 'Cancelar mesmo assim'}
        </button>
      }
    >
      <Barra titulo="Cancelar reserva" onVoltar={onVoltar} />
      <h2 className="text-[24px] font-semibold tracking-[-0.02em] text-ink">Prefere outro horário?</h2>
      {ofertas.isPending ? (
        <p className="mt-1 text-body-sm text-ink-3">Procurando horários livres com a {nome}…</p>
      ) : lista.length ? (
        <>
          <p className="mt-1 text-body-sm text-ink-3">Esses estão livres com a {nome}. Um toque e sua reserva muda.</p>
          <div role="group" aria-label="Outros horários" className="mt-4 grid grid-cols-3 gap-2">
            {lista.map((o) => (
              <button
                key={o.inicio}
                type="button"
                disabled={ocupado !== null}
                onClick={() => void escolher(o)}
                aria-label={`Mudar para ${rotuloDoDia(o.inicio.slice(0, 10), hoje)} às ${o.inicio.slice(11, 16)}`}
                className={cn('flex min-h-[70px] flex-col items-center justify-center gap-1 rounded-card bg-tile/90 px-1 shadow-lift ring-1 ring-inset ring-ink/7 disabled:opacity-60', focusRing)}
              >
                <span className="text-meta text-ink-2">{rotuloDoDia(o.inicio.slice(0, 10), hoje)}</span>
                {ocupado === o.inicio ? (
                  <Loader2Icon className="size-5 animate-spin text-purple-ink motion-reduce:animate-none" aria-hidden="true" />
                ) : (
                  <b className="text-[18px] font-semibold text-purple-ink tabular-nums">{o.inicio.slice(11, 16)}</b>
                )}
              </button>
            ))}
          </div>
        </>
      ) : (
        <p className="mt-1 text-body-sm text-ink-3">{ofertas.isError ? 'Não deu para buscar outros horários agora.' : `Sem outro horário livre com a ${nome} nos próximos dias.`}</p>
      )}
      <button type="button" onClick={onTodos} className={cn('mt-3 min-h-11 text-body-lg font-medium text-purple-ink', focusRing)}>
        Ver todos os horários
      </button>

      <fieldset className="mt-5">
        <legend className="mx-0.5 mb-2 text-body-sm text-ink-2">Se for cancelar mesmo, conta pra gente o motivo (opcional)</legend>
        <div className="flex flex-wrap gap-2">
          {MOTIVOS.map((m) => (
            <button key={m} type="button" aria-pressed={motivo === m} onClick={() => setMotivo((a) => (a === m ? null : m))} className={chip}>
              {m}
            </button>
          ))}
        </div>
      </fieldset>
    </Tela>
  )
}

function TelaRemarcar({
  slug,
  r,
  hoje,
  onVoltar,
  onRemarcar,
}: {
  slug: string
  r: ResumoReserva
  hoje: string
  onVoltar: () => void
  onRemarcar: (inicio: string) => Promise<'ok' | 'tomado' | 'erro'>
}) {
  // Como no lab, abre em amanhã; o atalho "Próximo horário livre" cobre hoje.
  const [dia, setDia] = React.useState(() => somarDias(hoje, 1))
  const [horario, setHorario] = React.useState<HorarioLivre | null>(null)
  const [tomados, setTomados] = React.useState<Set<string>>(() => new Set())
  const [tomadoAviso, setTomadoAviso] = React.useState(false)
  const [enviando, setEnviando] = React.useState(false)

  const confirmar = async () => {
    if (!horario) return
    setEnviando(true)
    const res = await onRemarcar(horario.inicio)
    setEnviando(false)
    if (res === 'tomado') {
      setTomados((t) => new Set(t).add(horario.inicio))
      setTomadoAviso(true)
      setHorario(null)
    }
  }

  return (
    <Tela
      rodape={
        <button type="button" disabled={!horario || enviando} onClick={() => void confirmar()} className={cn(botaoCoral, 'flex-1')}>
          {enviando ? (
            <Loader2Icon className="size-5 animate-spin motion-reduce:animate-none" aria-label="Remarcando…" />
          ) : horario ? (
            `Remarcar para ${rotuloDoDia(horario.inicio.slice(0, 10), hoje)} · ${horario.hora}`
          ) : (
            'Escolha o novo horário'
          )}
        </button>
      }
    >
      <Barra titulo="Remarcar" onVoltar={onVoltar} />
      <p className="text-body-sm text-ink-3">
        {r.servico.nome} com {primeiroNome(r.profissional.nome)} · {duracao(r.duracaoMinutos)}
      </p>
      {tomadoAviso ? (
        <div role="alert" className="mt-3.5 flex items-center gap-3 rounded-[20px] bg-tile/90 p-3 shadow-soft ring-1 ring-inset ring-ink/6">
          <span aria-hidden="true" className="grid size-9 flex-none place-items-center rounded-full bg-amber-50 text-amber-ink">
            <AlertTriangleIcon className="size-[18px]" strokeWidth={2} />
          </span>
          <span>
            <b className="block text-body-lg font-semibold text-ink">Esse horário acabou de ser reservado</b>
            <span className="block text-label text-ink-3">Sua reserva continua no horário de antes.</span>
          </span>
        </div>
      ) : null}
      <QuandoCliente
        consulta={{ slug, servicoId: r.servico.id, adicionais: r.adicionais.map((a) => a.id), profissionalId: r.profissional.id }}
        hoje={hoje}
        dia={dia}
        horario={horario}
        tomados={tomados}
        naEspera={new Set()}
        onDia={(d) => {
          setDia(d)
          setHorario((h) => (h?.inicio.startsWith(d) ? h : null))
        }}
        onHorario={(h) => {
          setDia(h.inicio.slice(0, 10))
          setHorario(h)
        }}
      />
    </Tela>
  )
}

function LinkInvalido({ slug }: { slug: string }) {
  return (
    <Tela
      rodape={
        <a href={`/${slug}/agendar`} className={cn(botaoCoral, 'flex-1')}>
          Fazer uma reserva
        </a>
      }
    >
      <div role="alert" className="mt-16 text-center">
        <h1 className="text-heading font-semibold tracking-[-0.02em] text-ink">Link inválido ou expirado</h1>
        <p className="mt-1.5 text-body text-ink-2">Abra o link que chegou no seu WhatsApp ou fale com o salão.</p>
      </div>
    </Tela>
  )
}
