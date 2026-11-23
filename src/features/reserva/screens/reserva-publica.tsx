'use client'

import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangleIcon,
  CalendarPlusIcon,
  CheckIcon,
  ChevronRightIcon,
  ClockIcon,
  CoffeeIcon,
  HomeIcon,
  LinkIcon,
  Loader2Icon,
  SparklesIcon,
  SunIcon,
  UserIcon,
  UsersIcon,
  WifiIcon,
  XIcon,
  ZapIcon,
  MessageCircleIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import posthog from 'posthog-js'

import { formatBRL, Money, ReadStateView } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/components/v3/avatar'
import { primeiroNome } from '@/features/shared/formato'
import { toReadState } from '@/features/shared/query'
import { cn } from '@/lib/utils'
import {
  carregarVitrine,
  criarReserva,
  entrarNaEspera,
  ErroDaReserva,
  type Origem,
  type ReciboReserva,
  type ServicoVitrine,
  type Vitrine,
} from '../api/reserva-client'
import { resolverMarcarDeNovo } from '../api/minha-reserva-client'
import { FolhaEspera, FolhaPerfil, FolhaServico, type PerfilSalvo } from '../screens/folhas'
import {
  arquivoIcs,
  duracao,
  duracaoTotal,
  hojeNoFuso,
  ORIGENS,
  precoCurto,
  rotuloDoDia,
  rotuloProximo,
  semanaCurta,
  telefoneValido,
  totalEstimado,
  type HorarioLivre,
} from '../model/model'
import { botaoCoral, botaoSuave, Capa, campo, chip, ComoChegar, MarcaFeito, Passo, Resumo, Tela, type DadosDoResumo } from '../components/partes'
import { QuandoCliente } from './quando-cliente'

type Etapa = 'vitrine' | 'com-quem' | 'quando' | 'dados' | 'confirmada'
const QUALQUER = 'qualquer'
const posthogEnabled = Boolean(
  process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN && process.env.NEXT_PUBLIC_POSTHOG_HOST,
)

interface Rascunho {
  etapa: Etapa
  servicoId: string | null
  adicionais: string[]
  /** id da profissional ou `QUALQUER` (sem preferência). */
  profissional: string | null
  pulouComQuem: boolean
  dia: string | null
  horario: HorarioLivre | null
  segunda: boolean
  /** Segunda reserva: só horários a partir do fim da primeira ("depois do seu"). */
  aPartirDe?: string | null
}

/** Cores do confete da confirmação (lab `cli-09`). */
const CONFETE = ['#907AD6', '#F28482', '#F3C9A0', '#C9B8F2']

const RASCUNHO_VAZIO: Rascunho = { etapa: 'vitrine', servicoId: null, adicionais: [], profissional: null, pulouComQuem: false, dia: null, horario: null, segunda: false }

interface Confirmada {
  recibo: ReciboReserva
  resumo: DadosDoResumo
  nome: string
}

function linkWhatsappSalao(n: string): string {
  if (n.startsWith('http')) return n
  const d = n.replace(/\D/g, '')
  return `https://wa.me/${d.startsWith('55') ? d : `55${d}`}`
}

const novaChave = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`)

export interface ReservaPublicaProps {
  slug: string
  /** `?profissional=` do link pessoal (`/{slug}/{apelido}` redireciona para cá). */
  profissionalDoLink?: string | null
  /** `?de-novo=` do link pessoal do agradecimento ("Marcar de novo", `BR-CLI-010`). */
  marcarDeNovo?: string | null
}

/**
 * Reserva pública v3 (lab `v3-cli.js`, `cli-01` … `cli-10`, `cli-16/17`): vitrine com fotos → folha do serviço →
 * adicionais → com quem → quando → seus dados → confirmada, com perfil opcional e lista de espera no dia lotado.
 */
export function ReservaPublica({ slug, profissionalDoLink = null, marcarDeNovo = null }: ReservaPublicaProps) {
  const vitrine = useQuery({ queryKey: ['reserva', slug, 'vitrine'], queryFn: ({ signal }) => carregarVitrine(slug, signal), staleTime: 60_000 })

  return (
    <ReadStateView
      state={toReadState(vitrine)}
      onRetry={() => void vitrine.refetch()}
      errorTitle={vitrine.error && 'kind' in vitrine.error && vitrine.error.kind === 'not-found' ? 'Salão não encontrado' : 'Não foi possível abrir a vitrine'}
      errorDescription="Confira o link e a internet e tente de novo."
      rows={4}
      className={vitrine.data ? undefined : 'mx-auto mt-16 max-w-[400px]'}
    >
      {(v) => <Fluxo slug={slug} vitrine={v} profissionalDoLink={profissionalDoLink} marcarDeNovo={marcarDeNovo} />}
    </ReadStateView>
  )
}

function Fluxo({ slug, vitrine, profissionalDoLink, marcarDeNovo }: { slug: string; vitrine: Vitrine; profissionalDoLink: string | null; marcarDeNovo: string | null }) {
  const queryClient = useQueryClient()
  const hoje = hojeNoFuso(vitrine.salao.timeZone)
  const [r, setR] = React.useState<Rascunho>(RASCUNHO_VAZIO)
  const [categoria, setCategoria] = React.useState('todos')
  const [folha, setFolha] = React.useState<{ servicoId: string; modo: 'info' | 'adicionais' } | null>(null)
  const [nome, setNome] = React.useState('')
  const [telefone, setTelefone] = React.useState('')
  const [origem, setOrigem] = React.useState<Origem | null>(null)
  const [tentouEnviar, setTentouEnviar] = React.useState(false)
  const [enviando, setEnviando] = React.useState(false)
  const [erro, setErro] = React.useState<string | null>(null)
  const [tomadoAviso, setTomadoAviso] = React.useState(false)
  const [tomados, setTomados] = React.useState<Set<string>>(() => new Set())
  const [naEspera, setNaEspera] = React.useState<Set<string>>(() => new Set())
  const [diaEspera, setDiaEspera] = React.useState<string | null>(() => (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('espera') ? hojeNoFuso(null) : null))
  const [confirmada, setConfirmada] = React.useState<Confirmada | null>(null)
  const [perfilAberto, setPerfilAberto] = React.useState(false)
  const [perfil, setPerfil] = React.useState<PerfilSalvo | null>(null)
  const chave = React.useRef<string | null>(null)
  const [deNovo, setDeNovo] = React.useState<string | null>(null)
  const [grantCliente, setGrantCliente] = React.useState<string | null>(null)

  const servico = vitrine.servicos.find((s) => s.id === r.servicoId) ?? null
  const adicionais = servico ? servico.adicionais.filter((a) => r.adicionais.includes(a.id)) : []
  const escolha = servico ? { servico, adicionais } : null
  const profissionalNome = (id: string | null) => (id === QUALQUER ? 'Sem preferência' : (servico?.profissionais.find((p) => p.id === id)?.nome ?? ''))
  const fusoTexto = !vitrine.salao.timeZone || vitrine.salao.timeZone === 'America/Sao_Paulo' ? 'horário de Brasília' : 'horário do salão'

  const ir = (mudanca: Partial<Rascunho>) => {
    setR((atual) => ({ ...atual, ...mudanca }))
    if (typeof window !== 'undefined') window.scrollTo?.({ top: 0 })
  }

  // "Marcar de novo" (lab `cli-15`): o link pessoal traz serviço, adicionais e profissional da última vez; abre direto
  // no "Quando?" com o nome preenchido. Link expirado (410) cai na vitrine com aviso.
  const resolvido = React.useRef<string | null>(null)
  React.useEffect(() => {
    if (!marcarDeNovo || resolvido.current === marcarDeNovo) return
    resolvido.current = marcarDeNovo
    resolverMarcarDeNovo(marcarDeNovo)
      .then((d) => {
        const s = vitrine.servicos.find((x) => x.id === d.servicoId)
        if (!s) {
          toast('O serviço da última vez não está mais na vitrine. Escolha outro.')
          return
        }
        const pro = d.profissionalId && s.profissionais.some((p) => p.id === d.profissionalId) ? d.profissionalId : s.profissionais.length === 1 ? s.profissionais[0].id : QUALQUER
        setNome(d.cliente.nome)
        setDeNovo(d.cliente.nome)
        setGrantCliente(d.grant)
        setR({
          ...RASCUNHO_VAZIO,
          etapa: 'quando',
          servicoId: s.id,
          adicionais: d.adicionais.filter((a) => s.adicionais.some((x) => x.id === a)),
          profissional: pro,
          pulouComQuem: true,
          dia: diaInicial(s, hoje),
        })
      })
      .catch(() => toast('Esse link expirou. Escolha o serviço na vitrine.'))
  }, [marcarDeNovo, vitrine, hoje])

  // ---------- ações da vitrine ----------
  const abrirServico = (id: string) => setFolha({ servicoId: id, modo: r.servicoId === id && servicoTemAdicionais(id) ? 'adicionais' : 'info' })
  const servicoTemAdicionais = (id: string) => (vitrine.servicos.find((s) => s.id === id)?.adicionais.length ?? 0) > 0
  const escolherServico = () => {
    if (!folha) return
    const s = vitrine.servicos.find((x) => x.id === folha.servicoId)
    if (!s) return
    setR((atual) => ({ ...atual, servicoId: s.id, adicionais: [], horario: null }))
    if (s.adicionais.length) setFolha({ servicoId: s.id, modo: 'adicionais' })
    else setFolha(null)
  }
  const alternarAdicional = (id: string) =>
    setR((atual) => ({ ...atual, horario: null, adicionais: atual.adicionais.includes(id) ? atual.adicionais.filter((x) => x !== id) : [...atual.adicionais, id] }))

  const comecar = () => {
    if (!servico) return
    const pros = servico.profissionais
    const doLink = profissionalDoLink && pros.some((p) => p.id === profissionalDoLink) ? profissionalDoLink : null
    const unica = pros.length === 1 ? pros[0].id : null
    const direto = doLink ?? unica
    ir({ etapa: direto ? 'quando' : 'com-quem', profissional: direto, pulouComQuem: !!direto, dia: diaInicial(servico, hoje), horario: null })
  }

  const voltar = () => {
    if (r.etapa === 'com-quem') ir({ etapa: 'vitrine' })
    else if (r.etapa === 'quando') ir({ etapa: r.pulouComQuem ? 'vitrine' : 'com-quem' })
    else if (r.etapa === 'dados') ir({ etapa: 'quando' })
  }

  // ---------- reservar ----------
  async function confirmar() {
    setTentouEnviar(true)
    if (!servico || !r.horario || !escolha) return
    if (!grantCliente && (!nome.trim() || !telefoneValido(telefone))) {
      toast('Preencha nome e WhatsApp com DDD')
      return
    }
    setErro(null)
    setEnviando(true)
    chave.current ??= novaChave()
    const profissionalId = r.profissional && r.profissional !== QUALQUER ? r.profissional : r.horario.profissionalId
    try {
      const recibo = await criarReserva(
        slug,
        { profissionalId, servicoId: servico.id, adicionais: r.adicionais, inicio: r.horario.inicio, clienteNome: nome, clienteTelefone: telefone, origem, grantCliente },
        chave.current,
      )
      chave.current = null
      if (posthogEnabled) {
        posthog.capture('public_booking_created', {
          additional_count: r.adicionais.length,
          has_professional_preference: r.profissional !== null && r.profissional !== QUALQUER,
          booking_origin: origem,
        })
      }
      setConfirmada({
        recibo,
        nome,
        resumo: {
          servico,
          adicionais: adicionais.map((a) => a.nome),
          profissional: recibo.profissional,
          profissionalApoio: servico.profissionais.find((x) => x.nome === recibo.profissional)?.especialidade ?? null,
          quando: `${rotuloDoDia(recibo.reserva.dataHoraCivil.slice(0, 10), hoje)} · ${recibo.reserva.dataHoraCivil.slice(11, 16)}`,
          duracaoMin: recibo.duracaoTotal,
          fusoTexto,
          total: recibo.preco,
        },
      })
      void queryClient.invalidateQueries({ queryKey: ['reserva', slug] })
      ir({ etapa: 'confirmada' })
    } catch (e) {
      const conflito = e instanceof ErroDaReserva && e.http.kind === 'conflict'
      if (conflito) {
        // Alguém reservou segundos antes: risca o horário, mantém o resto e volta ao "Quando?" (lab `taken`).
        chave.current = null
        const perdido = r.horario.inicio
        setTomados((t) => new Set(t).add(perdido))
        setTomadoAviso(true)
        void queryClient.invalidateQueries({ queryKey: ['reserva', slug, 'disponibilidade'] })
        ir({ etapa: 'quando', horario: null })
      } else {
        if (!(e instanceof ErroDaReserva && e.http.kind === 'network')) chave.current = null
        setErro(e instanceof ErroDaReserva && e.http.kind === 'network' ? 'Sem conexão. Sua reserva ainda não foi feita; tente de novo.' : 'Não foi possível reservar agora. Tente de novo em instantes.')
      }
    } finally {
      setEnviando(false)
    }
  }

  async function entrarEspera(p: { periodo: 'qualquer' | 'manha' | 'tarde'; nome: string; telefone: string }): Promise<string | null> {
    if (!servico || !diaEspera) return null
    try {
      await entrarNaEspera(
        slug,
        { servicoId: servico.id, profissionalId: r.profissional && r.profissional !== QUALQUER ? r.profissional : null, clienteNome: p.nome, clienteTelefone: p.telefone, data: diaEspera, periodo: p.periodo },
        novaChave(),
      )
      if (posthogEnabled) {
        posthog.capture('public_waitlist_joined', {
          period: p.periodo,
          has_professional_preference: r.profissional !== null && r.profissional !== QUALQUER,
        })
      }
      if (!nome.trim()) setNome(p.nome)
      if (!telefoneValido(telefone)) setTelefone(p.telefone)
      setNaEspera((s) => new Set(s).add(diaEspera))
      toast(`Pronto: se abrir vaga em ${rotuloDoDia(diaEspera, hoje).toLowerCase()}, você recebe um aviso no WhatsApp`)
      setDiaEspera(null)
      return null
    } catch (e) {
      return e instanceof ErroDaReserva && e.http.kind === 'validation' ? 'A lista de espera não aceitou esses dados. Confira o WhatsApp.' : 'Não foi possível entrar na lista agora. Tente de novo.'
    }
  }

  // "Aproveite a ida": segunda reserva com nome, WhatsApp e dia já preenchidos (lab `ck-second`).
  const segundaReserva = (s: ServicoVitrine, dia: string, aPartirDe: string) => {
    setConfirmada(null)
    setPerfil(null)
    setTomadoAviso(false)
    setErro(null)
    setTentouEnviar(false)
    const pro = s.profissionais[0]?.id ?? QUALQUER
    ir({ ...RASCUNHO_VAZIO, etapa: 'quando', servicoId: s.id, profissional: pro, pulouComQuem: true, dia, segunda: true, aPartirDe })
  }

  const recomecar = () => {
    setConfirmada(null)
    setPerfil(null)
    setTomadoAviso(false)
    setErro(null)
    setTentouEnviar(false)
    setNome('')
    setTelefone('')
    setOrigem(null)
    setCategoria('todos')
    ir(RASCUNHO_VAZIO)
  }

  // ---------- telas ----------
  const folhaServico = folha ? (vitrine.servicos.find((s) => s.id === folha.servicoId) ?? null) : null
  const folhas = (
    <>
      <FolhaServico
        servico={folhaServico}
        modo={folha?.modo ?? 'info'}
        rotuloProximo={folhaServico?.proximoHorario ? rotuloProximo(folhaServico.proximoHorario, hoje) : null}
        adicionais={r.adicionais}
        onFechar={() => setFolha(null)}
        onEscolher={escolherServico}
        onAlternar={alternarAdicional}
      />
      <FolhaEspera dia={diaEspera} rotulo={diaEspera ? rotuloDoDia(diaEspera, hoje) : ''} nome={nome} telefone={telefone} onFechar={() => setDiaEspera(null)} onEntrar={entrarEspera} />
      <FolhaPerfil
        aberta={perfilAberto}
        slug={slug}
        telefone={confirmada ? telefone : ''}
        grantInicial={confirmada?.recibo.grantPerfil ?? null}
        salaoNome={vitrine.salao.nome}
        onFechar={() => setPerfilAberto(false)}
        onSalvo={(p) => {
          setPerfil(p)
          setPerfilAberto(false)
          toast('Perfil salvo. O salão já vê seus cuidados na ficha.')
        }}
      />
    </>
  )

  if (r.etapa === 'confirmada' && confirmada) {
    return (
      <>
        <TelaConfirmada
          c={confirmada}
          vitrine={vitrine}
          hoje={hoje}
          perfil={perfil}
          segunda={r.segunda}
          onPerfil={() => setPerfilAberto(true)}
          onSegunda={segundaReserva}
          onVoltar={recomecar}
        />
        {folhas}
      </>
    )
  }

  if (r.etapa === 'vitrine' || !servico || !escolha) {
    return (
      <>
        <TelaVitrine
          vitrine={vitrine}
          hoje={hoje}
          categoria={categoria}
          onCategoria={setCategoria}
          escolhido={servico}
          onAbrir={abrirServico}
          rodape={
            servico && escolha ? (
              <>
                <button
                  type="button"
                  aria-label="Remover"
                  onClick={() => setR((a) => ({ ...a, servicoId: null, adicionais: [] }))}
                  className={cn('grid size-[26px] flex-none place-items-center rounded-full bg-ink/6 text-ink-2', focusRing)}
                >
                  <XIcon className="size-3.5" strokeWidth={2.4} aria-hidden="true" />
                </button>
                <Capa categoria={servico.categoria} foto={servico.fotos[0]} className="size-[52px] rounded-[14px]" icone={20} />
                <div className="flex min-w-0 flex-1 flex-col">
                  <small className="truncate text-caption text-ink-3">
                    {servico.nome}
                    {adicionais.length ? ` + ${adicionais.length}` : ''} · {duracao(duracaoTotal(escolha))}
                  </small>
                  <Money value={totalEstimado(escolha)} className="text-[20px]" />
                </div>
                <button type="button" onClick={comecar} className={cn(botaoCoral, 'flex-none px-[18px]')}>
                  Escolher horário
                </button>
              </>
            ) : null
          }
        />
        {folhas}
      </>
    )
  }

  if (r.etapa === 'com-quem') {
    return (
      <>
        <Tela>
          <Passo n={1} titulo="Com quem?" subtitulo={`${servico.nome} · ${duracao(duracaoTotal(escolha))}`} onVoltar={voltar} />
          <ul role="radiogroup" aria-label="Profissional" className="mt-3.5 rounded-tile bg-tile/90 px-3.5 shadow-lift ring-1 ring-inset ring-ink/7">
            {[{ id: QUALQUER, nome: 'Sem preferência' }, ...servico.profissionais].map((p) => (
              <li key={p.id} className="border-b border-hair last:border-b-0">
                <button
                  type="button"
                  role="radio"
                  aria-checked={r.profissional === p.id}
                  onClick={() => ir({ profissional: p.id, horario: null, etapa: 'quando', pulouComQuem: false, dia: r.dia ?? diaInicial(servico, hoje) })}
                  className={cn('flex min-h-[66px] w-full items-center gap-3 py-3 text-left', focusRing)}
                >
                  {p.id === QUALQUER ? (
                    <span aria-hidden="true" className="grid size-11 flex-none place-items-center rounded-full bg-purple-50 text-purple-d">
                      <SparklesIcon className="size-[19px]" strokeWidth={2} />
                    </span>
                  ) : (
                    <Avatar nome={p.nome} tamanho={44} />
                  )}
                  <span className="min-w-0 flex-1">
                    <b className="block text-title-sm font-semibold text-ink">{p.nome}</b>
                    {p.id === QUALQUER ? (
                      <span className="block text-label text-ink-3">o primeiro horário livre entre elas</span>
                    ) : (
                      <span className="block text-label text-ink-3">
                        {[
                          'especialidade' in p && p.especialidade ? p.especialidade : null,
                          'proximoHorario' in p && p.proximoHorario ? `próximo: ${rotuloProximo(p.proximoHorario as string, hoje).toLowerCase()}` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'horários disponíveis'}
                      </span>
                    )}
                  </span>
                  <ChevronRightIcon className="size-[18px] flex-none text-ink-3" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </Tela>
        {folhas}
      </>
    )
  }

  if (r.etapa === 'quando') {
    const dia = r.dia ?? hoje
    return (
      <>
        <Tela
          rodape={
            <button type="button" disabled={!r.horario} onClick={() => ir({ etapa: 'dados' })} className={cn(botaoCoral, 'flex-1')}>
              {r.horario ? `Continuar · ${rotuloDoDia(r.horario.inicio.slice(0, 10), hoje)} · ${r.horario.hora}` : 'Escolha um horário'}
            </button>
          }
        >
          <Passo n={2} titulo="Quando?" subtitulo={`${servico.nome} com ${profissionalNome(r.profissional)} · ${duracao(duracaoTotal(escolha))}`} onVoltar={voltar} />
          {deNovo ? (
            <div className="mt-3.5 flex items-center gap-3 rounded-[20px] bg-tile/90 p-3 shadow-lift ring-1 ring-inset ring-ink/7">
              <Avatar nome={deNovo} tamanho={40} />
              <span className="min-w-0 flex-1">
                <b className="block text-body-lg font-semibold text-ink">Oi, {primeiroNome(deNovo)}! Marcando de novo</b>
                <span className="block text-label text-ink-3">
                  {servico.nome}
                  {r.profissional && r.profissional !== QUALQUER ? ` com ${profissionalNome(r.profissional)}` : ''}, como da última vez.
                </span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setDeNovo(null)
                  ir(RASCUNHO_VAZIO)
                }}
                className={cn('inline-flex min-h-10 flex-none items-center rounded-full bg-ink/6 px-3.5 text-body-sm font-semibold text-ink', focusRing)}
              >
                Trocar
              </button>
            </div>
          ) : null}
          {r.segunda ? (
            <Aviso icone={<SparklesIcon className="size-[17px]" strokeWidth={2} />} titulo="Segunda reserva no mesmo dia" texto="Seu nome e WhatsApp já estão preenchidos" />
          ) : null}
          {tomadoAviso ? (
            <Aviso
              tom="alerta"
              icone={<AlertTriangleIcon className="size-[18px]" strokeWidth={2} />}
              titulo="Esse horário acabou de ser reservado"
              texto="Alguém confirmou segundos antes. O que você escolheu continua salvo."
            />
          ) : null}
          <QuandoCliente
            consulta={{ slug, servicoId: servico.id, adicionais: r.adicionais, profissionalId: r.profissional && r.profissional !== QUALQUER ? r.profissional : null }}
            hoje={hoje}
            dia={dia}
            horario={r.horario}
            tomados={tomados}
            naEspera={naEspera}
            aPartirDe={r.aPartirDe ?? null}
            onDia={(d) => setR((a) => ({ ...a, dia: d, horario: a.horario?.inicio.startsWith(d) ? a.horario : null }))}
            onHorario={(h) => setR((a) => ({ ...a, dia: h.inicio.slice(0, 10), horario: h }))}
            onEspera={setDiaEspera}
          />
        </Tela>
        {folhas}
      </>
    )
  }

  // r.etapa === 'dados'
  const resumo: DadosDoResumo = {
    servico,
    adicionais: adicionais.map((a) => a.nome),
    profissional: profissionalNome(r.profissional),
    profissionalApoio: r.profissional === QUALQUER ? 'a primeira livre' : null,
    quando: r.horario ? `${rotuloDoDia(r.horario.inicio.slice(0, 10), hoje)} · ${r.horario.hora}` : '—',
    duracaoMin: duracaoTotal(escolha),
    fusoTexto,
    total: totalEstimado(escolha),
  }
  const nomeInvalido = tentouEnviar && !nome.trim()
  const telInvalido = tentouEnviar && !telefoneValido(telefone)
  return (
    <>
      <Tela
        rodape={
          <>
            <div className="flex flex-col">
              <small className="text-caption text-ink-3">Total</small>
              <Money value={resumo.total} className="text-[24px]" />
            </div>
            <button type="button" disabled={enviando} onClick={() => void confirmar()} className={cn(botaoCoral, 'flex-1')}>
              {enviando ? (
                <>
                  <Loader2Icon className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  <span className="sr-only">Reservando…</span>
                </>
              ) : (
                'Confirmar reserva'
              )}
            </button>
          </>
        }
      >
        <Passo n={3} titulo={grantCliente ? 'Confirmar' : 'Seus dados'} subtitulo={grantCliente ? 'Como da última vez' : 'Sem criar conta'} onVoltar={voltar} />
        <div className="mt-3.5">
          <Resumo d={resumo} />
        </div>
        {grantCliente ? (
          <p className="mt-3 text-body-sm text-ink-3">Reserva em nome de {primeiroNome(nome)}, com o WhatsApp que o salão já tem.</p>
        ) : (
          <>
        <label className="mt-3 block">
          <span className="mx-1 mb-1.5 block text-label font-medium text-ink-2">Nome</span>
          <input className={campo} autoComplete="name" placeholder="Como podemos te chamar" value={nome} onChange={(e) => setNome(e.target.value)} aria-invalid={nomeInvalido} />
        </label>
        <label className="mt-3 block">
          <span className="mx-1 mb-1.5 block text-label font-medium text-ink-2">WhatsApp</span>
          <input className={campo} inputMode="tel" autoComplete="tel" placeholder="(47) 90000-0000" value={telefone} onChange={(e) => setTelefone(e.target.value)} aria-invalid={telInvalido} />
          <small className="mx-1 mt-1.5 block text-caption text-ink-3">Usado só para falar sobre esta reserva.</small>
        </label>
          </>
        )}
        <fieldset className="mt-3">
          <legend className="mx-1 mb-1.5 text-label font-medium text-ink-2">
            Como conheceu o salão? <span className="font-normal text-ink-3">opcional</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {ORIGENS.map(([v, l]) => (
              <button key={v} type="button" aria-pressed={origem === v} onClick={() => setOrigem((o) => (o === v ? null : v))} className={chip}>
                {l}
              </button>
            ))}
          </div>
        </fieldset>
        {erro ? (
          <p role="alert" className="mt-4 rounded-[16px] bg-red/8 px-3.5 py-3 text-body-sm font-medium text-red">
            {erro}
          </p>
        ) : null}
      </Tela>
      {folhas}
    </>
  )
}

/** Soma minutos a um horário civil `AAAA-MM-DDTHH:mm`, sem fuso (só para comparar horários do mesmo salão). */
function somarMinutos(civil: string, minutos: number): string {
  const d = new Date(`${civil.slice(0, 16)}:00Z`)
  d.setUTCMinutes(d.getUTCMinutes() + minutos)
  return d.toISOString().slice(0, 16)
}

/** Primeiro dia aberto da tela "Quando?": o do próximo horário do serviço, ou hoje. */
function diaInicial(s: ServicoVitrine, hoje: string): string {
  const d = s.proximoHorario?.slice(0, 10)
  return d && d >= hoje ? d : hoje
}

function Aviso({ icone, titulo, texto, tom = 'info' }: { icone: React.ReactNode; titulo: string; texto: string; tom?: 'info' | 'alerta' }) {
  return (
    <div role={tom === 'alerta' ? 'alert' : undefined} className="mt-3.5 flex items-center gap-3 rounded-[20px] bg-tile/90 p-3 shadow-soft ring-1 ring-inset ring-ink/6">
      <span aria-hidden="true" className={cn('grid size-9 flex-none place-items-center rounded-full', tom === 'alerta' ? 'bg-amber-50 text-amber' : 'bg-purple-50 text-purple-d')}>
        {icone}
      </span>
      <span className="min-w-0">
        <b className="block text-body-lg font-semibold text-ink">{titulo}</b>
        <span className="block text-label text-ink-3">{texto}</span>
      </span>
    </div>
  )
}

function horaCurta(hhmm: string): string {
  const [h, m] = hhmm.split(':')
  return `${Number(h)}h${m && m !== '00' ? m : ''}`
}

function iconeComodidade(nome: string) {
  const n = nome.toLowerCase()
  if (n.includes('estacionamento')) return <HomeIcon className="size-[13px]" strokeWidth={2} aria-hidden="true" />
  if (n.includes('ar') || n.includes('condicionado')) return <SunIcon className="size-[13px]" strokeWidth={2} aria-hidden="true" />
  if (n.includes('wi-fi') || n.includes('wifi')) return <WifiIcon className="size-[13px]" strokeWidth={2} aria-hidden="true" />
  if (n.includes('cafe') || n.includes('café')) return <CoffeeIcon className="size-[13px]" strokeWidth={2} aria-hidden="true" />
  return <CheckIcon className="size-[13px]" strokeWidth={2} aria-hidden="true" />
}

function TelaVitrine({
  vitrine,
  hoje,
  categoria,
  onCategoria,
  escolhido,
  onAbrir,
  rodape,
}: {
  vitrine: Vitrine
  hoje: string
  categoria: string
  onCategoria: (c: string) => void
  escolhido: ServicoVitrine | null
  onAbrir: (id: string) => void
  rodape: React.ReactNode
}) {
  const { salao } = vitrine
  const normalizar = (t: string) =>
    t
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()

  const usadas = new Set(vitrine.servicos.map((s) => normalizar(s.categoria)))
  const categorias = [
    { id: 'todos', nome: 'Todos' },
    ...vitrine.categorias.filter((c) => usadas.has(normalizar(c.id)) || usadas.has(normalizar(c.nome))),
  ]
  const lista = vitrine.servicos.filter((s) => categoria === 'todos' || normalizar(s.categoria) === normalizar(categoria))
  const iniciais = salao.nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')

  const hojeHorarios = vitrine.hojeAindaTem.length
    ? vitrine.hojeAindaTem
    : vitrine.servicos
        .flatMap((s) => (s.proximoHorario ? [s.proximoHorario] : []))
        .filter((h) => h.startsWith(hoje))
        .slice(0, 4)

  return (
    <Tela rodape={rodape}>
      <section aria-label={salao.nome} className="glass-accent rounded-hero px-5 pt-[22px] pb-5">
        <div className="flex items-center gap-3.5">
          <span aria-hidden="true" className="grid size-[58px] flex-none place-items-center rounded-[20px] bg-white/25 text-[20px] font-bold ring-1 ring-inset ring-white/40">
            {iniciais}
          </span>
          <div className="min-w-0">
            <h1 className="text-[26px] font-semibold tracking-[-0.02em]">{salao.nome}</h1>
            {salao.endereco ? <div className="truncate text-label opacity-90">{salao.endereco}</div> : null}
          </div>
        </div>
        <div className="mt-3.5 flex flex-wrap gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-[7px] text-meta font-medium ring-1 ring-inset ring-white/30 backdrop-blur-sm">
            <ClockIcon className="size-[13px]" strokeWidth={2} aria-hidden="true" />
            {salao.abertoHoje ? `Aberto até ${horaCurta(salao.abertoHoje.fecha)}` : 'Fechado hoje'}
          </span>
          {salao.comodidades.map((c) => (
            <span key={c} className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-[7px] text-meta font-medium ring-1 ring-inset ring-white/30 backdrop-blur-sm">
              {iconeComodidade(c)}
              {c}
            </span>
          ))}
        </div>
        <div className="mt-2.5 flex items-center gap-1.5 text-meta opacity-90">
          <UsersIcon className="size-[13px]" strokeWidth={2} aria-hidden="true" />
          Atendimento com hora marcada · confirmação na hora
        </div>
        {salao.whatsapp ? (
          <a
            href={linkWhatsappSalao(salao.whatsapp)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white/20 px-3 text-meta font-medium text-white ring-1 ring-inset ring-white/30"
          >
            <MessageCircleIcon className="size-[13px]" strokeWidth={2} aria-hidden="true" />
            Falar com o salão
          </a>
        ) : null}
      </section>

      {hojeHorarios.length ? (
        <div className="mx-0.5 mt-3.5 flex items-center gap-2 overflow-x-auto text-label whitespace-nowrap text-ink-2 [scrollbar-width:none]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-green">
            <ZapIcon className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
            Hoje ainda tem
          </span>
          {hojeHorarios.map((h) => (
            <b key={h} className="rounded-full bg-green/10 px-2.5 py-1 font-semibold text-[#23704B] tabular-nums">
              {h.slice(11, 16)}
            </b>
          ))}
        </div>
      ) : null}

      <div role="group" aria-label="Categorias" className="sticky top-0 z-[6] -mx-[18px] my-3 flex gap-2 overflow-x-auto bg-background/80 px-[18px] py-1.5 backdrop-blur-md [scrollbar-width:none]">
        {categorias.map((c) => {
          const ativo = categoria === c.id || (c.id !== 'todos' && normalizar(categoria) === normalizar(c.id))
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={ativo}
              onClick={() => onCategoria(c.id)}
              className={cn(
                'h-[38px] flex-none rounded-full px-4 text-body font-medium transition-all duration-150',
                ativo ? 'bg-ink text-white shadow-[0_8px_18px_-8px_rgba(26,28,35,.5)]' : 'bg-tile/90 text-ink-2 shadow-soft ring-1 ring-inset ring-ink/6',
                focusRing,
              )}
            >
              {c.nome}
            </button>
          )
        })}
      </div>

      {lista.length === 0 ? (
        <p className="rounded-tile bg-tile/80 px-5 py-8 text-center text-body text-ink-2">Nenhum serviço disponível agora.</p>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          {lista.map((s) => (
            <CartaoServico key={s.id} s={s} hoje={hoje} escolhido={escolhido?.id === s.id} onAbrir={() => onAbrir(s.id)} />
          ))}
        </div>
      )}
    </Tela>
  )
}

function CartaoServico({ s, hoje, escolhido, onAbrir, selo, info }: { s: ServicoVitrine; hoje: string; escolhido?: boolean; onAbrir: () => void; selo?: string; info?: string }) {
  const proximo = selo ?? (s.proximoHorario ? rotuloProximo(s.proximoHorario, hoje) : null)
  return (
    <button
      type="button"
      data-slot="cartao-servico"
      onClick={onAbrir}
      aria-label={`${s.nome}, ${formatBRL(s.preco)}${escolhido ? ', escolhido' : ''}`}
      className={cn(
        'relative aspect-[4/5] overflow-hidden rounded-panel text-left shadow-[0_10px_26px_-12px_rgba(60,40,120,.35)] transition-transform active:scale-[.97] motion-reduce:transition-none',
        escolhido && 'shadow-[0_0_0_3px_var(--purple),0_12px_28px_-10px_rgba(144,122,214,.6)]',
        focusRing,
      )}
    >
      <Capa categoria={s.categoria} foto={s.fotos[0]} className="absolute inset-0" />
      {proximo ? (
        <span className="absolute top-2 left-2 z-[3] inline-flex items-center gap-1 rounded-full bg-white/82 px-[9px] py-1 text-[10.5px] font-semibold text-[#23704B] backdrop-blur-md">
          <i aria-hidden="true" className="size-1.5 rounded-full bg-green" />
          {proximo}
        </span>
      ) : null}
      {s.maisPedido && !selo ? (
        <span className="absolute top-9 left-2 z-[3] inline-flex items-center gap-1 rounded-full bg-purple/90 px-[9px] py-1 text-[10.5px] font-semibold text-white backdrop-blur-md">
          <SparklesIcon className="size-[11px]" strokeWidth={2.2} aria-hidden="true" />
          Mais pedido
        </span>
      ) : null}
      {escolhido ? (
        <span aria-hidden="true" className="absolute top-2 right-2 z-[3] grid size-[26px] place-items-center rounded-full bg-purple text-white">
          <CheckIcon className="size-3.5" strokeWidth={3} />
        </span>
      ) : null}
      <span className="absolute inset-x-1.5 bottom-1.5 z-[3] flex flex-col gap-px rounded-card bg-ink/32 px-[11px] py-[9px] text-white shadow-[inset_0_.5px_0_rgba(255,255,255,.35)] backdrop-blur-lg">
        <b className="text-body leading-tight font-semibold">{s.nome}</b>
        <span className="text-caption opacity-92">{info ?? `${precoCurto(s.preco)} · ${duracao(s.duracaoMin)}`}</span>
      </span>
    </button>
  )
}

function TelaConfirmada({
  c,
  vitrine,
  hoje,
  perfil,
  segunda,
  onPerfil,
  onSegunda,
  onVoltar,
}: {
  c: Confirmada
  vitrine: Vitrine
  hoje: string
  perfil: PerfilSalvo | null
  segunda: boolean
  onPerfil: () => void
  onSegunda: (s: ServicoVitrine, dia: string, aPartirDe: string) => void
  onVoltar: () => void
}) {
  const { recibo, resumo } = c
  const dia = recibo.reserva.dataHoraCivil.slice(0, 10)
  const origem = typeof window !== 'undefined' ? window.location.origin : ''
  const link = `${origem}${recibo.reserva.linkMinhaReserva}`
  const linkVisivel = link.replace(/^https?:\/\//, '')
  const outras = vitrine.servicos.filter((s) => s.categoria !== resumo.servico.categoria)
  const cruzadas = [...outras.filter((s) => s.maisPedido), ...outras.filter((s) => !s.maisPedido)].slice(0, 2)

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(link)
      toast('Link copiado')
    } catch {
      toast('Não foi possível copiar. Segure o link para copiar.')
    }
  }
  const porNaAgenda = () => {
    const ics = arquivoIcs({
      inicio: recibo.reserva.dataHoraCivil,
      duracaoMin: recibo.duracaoTotal,
      titulo: `${recibo.servico} · ${vitrine.salao.nome}`,
      local: vitrine.salao.endereco,
      timeZone: vitrine.salao.timeZone,
    })
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'reserva.ics'
    a.click()
    URL.revokeObjectURL(url)
  }
  const pilula = cn('inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white/20 px-3 text-meta font-medium text-white ring-1 ring-inset ring-white/30', focusRing)

  return (
    <Tela
      rodape={
        <button type="button" onClick={onVoltar} className={cn(botaoSuave, 'flex-1')}>
          Voltar à vitrine
        </button>
      }
    >
      <div className="pt-[18px] text-center">
        <MarcaFeito />
        <h1 className="mt-[18px] text-[24px] font-semibold tracking-[-0.02em] text-ink">Reserva confirmada</h1>
        <p className="mt-0.5 text-body-sm text-ink-3">Te esperamos, {primeiroNome(c.nome) || 'até lá'}!</p>
      </div>
      <div aria-hidden="true" className="confetti">
        {Array.from({ length: 22 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 37) % 100}%`, background: CONFETE[i % 4], animationDelay: `${(i % 7) * 60}ms` }} />
        ))}
      </div>
      <div className="mt-5">
        <Resumo d={resumo} />
      </div>

      <section aria-label="Guarde este link" className="glass-accent mt-3 rounded-tile p-4">
        <div className="flex items-center justify-between">
          <span className="text-body-sm font-medium opacity-92">Guarde este link</span>
          <LinkIcon className="size-[18px]" strokeWidth={2} aria-hidden="true" />
        </div>
        <div className="mt-2.5 truncate text-[16px] font-semibold">{linkVisivel}</div>
        <div className="mt-0.5 text-label opacity-92">Para remarcar ou cancelar sem precisar ligar</div>
        <div className="mt-3.5 flex flex-wrap gap-1.5">
          <button type="button" onClick={() => void copiar()} className={pilula}>
            <LinkIcon className="size-[13px]" strokeWidth={2} aria-hidden="true" />
            Copiar
          </button>
          <button type="button" onClick={porNaAgenda} className={pilula}>
            <CalendarPlusIcon className="size-[13px]" strokeWidth={2} aria-hidden="true" />
            Pôr na agenda
          </button>
        </div>
      </section>

      {vitrine.salao.endereco ? <ComoChegar endereco={vitrine.salao.endereco} orientacao={recibo.reserva.comoChegar ?? vitrine.salao.comoChegar} /> : null}

      {perfil ? (
        <div className="mt-3 flex items-center gap-3 rounded-[20px] bg-green-50 p-3">
          <span aria-hidden="true" className="grid size-9 flex-none place-items-center rounded-full bg-green/14 text-green">
            <CheckIcon className="size-[18px]" strokeWidth={2.2} />
          </span>
          <span>
            <b className="block text-body-lg font-semibold text-ink">Perfil completo</b>
            <span className="block text-label text-ink-3">
              {[perfil.aniversario ? `aniversário ${perfil.aniversario}` : '', perfil.email ? 'e-mail' : '', perfil.cuidados ? `${perfil.cuidados} cuidado${perfil.cuidados > 1 ? 's' : ''}` : '']
                .filter(Boolean)
                .join(' · ') || 'salvo'}
            </span>
          </span>
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-3 rounded-tile bg-tile/90 p-3.5 shadow-lift ring-1 ring-inset ring-ink/7">
          <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-full ring-1 ring-ink/10 text-purple-d">
            <UserIcon className="size-[18px]" strokeWidth={2} />
          </span>
          <div className="min-w-0 flex-1">
            <b className="block text-body-lg font-semibold text-ink">Complete seu perfil</b>
            <span className="block text-label text-ink-3">Aniversário, e-mail e cuidados · 30 segundos</span>
          </div>
          <button type="button" onClick={onPerfil} className={cn('inline-flex min-h-11 flex-none items-center rounded-full bg-action px-4 text-body-sm font-semibold text-white', focusRing)}>
            Completar
          </button>
        </div>
      )}

      {!segunda && cruzadas.length ? (
        <section aria-label="Aproveite a ida" className="mt-5">
          <div className="mb-2.5 flex items-baseline justify-between px-0.5">
            <h2 className="text-title font-semibold tracking-[-0.015em] text-ink">Aproveite a ida</h2>
            <span className="text-meta text-ink-3">no mesmo dia</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {cruzadas.map((s) => (
              <CartaoServico
                key={s.id}
                s={s}
                hoje={hoje}
                selo={`${semanaCurta(dia)} depois do seu`}
                info={`${precoCurto(s.preco)}${s.profissionais[0] ? ` · com ${s.profissionais[0].nome}` : ''}`}
                onAbrir={() => onSegunda(s, dia, somarMinutos(recibo.reserva.dataHoraCivil, recibo.duracaoTotal))}
              />
            ))}
          </div>
        </section>
      ) : null}
    </Tela>
  )
}
