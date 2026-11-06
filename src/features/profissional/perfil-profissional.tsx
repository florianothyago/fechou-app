'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { BellIcon, ChevronRightIcon, ClockIcon, EyeIcon, HelpCircleIcon, LinkIcon, Loader2Icon, LogOutIcon, ScissorsIcon, Share2Icon } from 'lucide-react'
import Link from 'next/link'
import { toast } from 'sonner'
import { z } from 'zod'

import { ReadStateView } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/features/inicio/avatar'
import { NotificacoesEmFolha } from '@/features/shell/notification-bell'
import { useShellMe, type ShellMe } from '@/features/shell/shell-session'
import { clearSessionCommands } from '@/features/shared/commands/session-command-storage'
import { requestJson } from '@/features/shared/http/request-json'
import { STALE_TIME_CADASTRO_MS, toReadState } from '@/features/shared/query'
import { cn } from '@/lib/utils'

const minutoDoDia = z.number().int().min(0).max(1440)

/**
 * O que o Perfil usa de `GET /api/profissional/me` (M4.BE-GANHOS-LAB): link pessoal pronto (`/{slug}/{apelido}` ou,
 * sem apelido, `/{slug}/agendar?profissional=id`), especialidade e escala efetiva (própria dentro do horário do salão).
 * Saldo e vínculo ficam fora da tela (Ganhos mostra o saldo).
 */
const perfilSchema = z.object({
  profissional: z.object({ id: z.string().min(1), nome: z.string().min(1) }),
  salao: z.object({ nome: z.string() }),
  linkPessoal: z.string().startsWith('/'),
  especialidade: z.string().nullable(),
  escala: z.array(z.object({ diaSemana: z.number().int().min(0).max(6), abreMin: minutoDoDia.nullable(), fechaMin: minutoDoDia.nullable() })),
  resumo: z.object({ servicosVinculados: z.array(z.object({ id: z.string().min(1), nome: z.string() })) }),
})

export type PerfilDaProfissional = z.infer<typeof perfilSchema>

export function decodificarPerfil(entrada: unknown): PerfilDaProfissional {
  return perfilSchema.parse(entrada)
}

/** Chave própria: dado da profissional logada, fora das famílias do salão; não sobrevive à tela. */
const CHAVE_PERFIL = ['profissional', 'perfil'] as const

function usePerfil() {
  return useQuery({
    queryKey: CHAVE_PERFIL,
    queryFn: ({ signal }) => requestJson('/api/profissional/me', decodificarPerfil, { signal, cache: 'no-store' }),
    staleTime: STALE_TIME_CADASTRO_MS,
    gcTime: 0,
  })
}

/** `Corte, Escova, Coloração e mais 2`. */
export function resumoDosServicos(nomes: readonly string[]): string {
  if (nomes.length === 0) return 'Nenhum serviço ainda (a gestora define)'
  if (nomes.length <= 3) return nomes.length === 1 ? nomes[0] : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`
  return `${nomes.slice(0, 3).join(', ')} e mais ${nomes.length - 3}`
}

/** Minutos do dia → `9h`, `18h30`. */
export function horaCurta(minutos: number): string {
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`
}

/** Link pessoal de reserva: o caminho vem pronto do servidor; a tela só acrescenta a origem. */
export function linkPessoal(origem: string, caminho: string): string {
  return `${origem}${caminho}`
}

const DIA_CURTO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
/** Semana começa na segunda, como no lab ("Ter a Sáb"). */
const ORDEM_DA_SEMANA = [1, 2, 3, 4, 5, 6, 0]

function juntar(partes: readonly string[]): string {
  return partes.length <= 1 ? (partes[0] ?? '') : `${partes.slice(0, -1).join(', ')} e ${partes[partes.length - 1]}`
}

/** Escala da semana em uma linha: `Ter a Sáb · 9h às 18h`, `Seg, Qua e Sex · 9h às 18h` ou, com horas diferentes, `Ter a Sex · 9h às 18h; Sáb · 9h às 14h`. */
export function resumoDaEscala(escala: PerfilDaProfissional['escala']): string {
  const porDia = new Map(escala.map((d) => [d.diaSemana, d]))
  const trechos: Array<{ dias: number[]; horas: string }> = []
  let anterior = -2
  ORDEM_DA_SEMANA.forEach((dia, posicao) => {
    const d = porDia.get(dia)
    if (!d || d.abreMin === null || d.fechaMin === null) return
    const horas = `${horaCurta(d.abreMin)} às ${horaCurta(d.fechaMin)}`
    const ultimo = trechos[trechos.length - 1]
    if (ultimo && anterior === posicao - 1 && ultimo.horas === horas) ultimo.dias.push(dia)
    else trechos.push({ dias: [dia], horas })
    anterior = posicao
  })
  if (trechos.length === 0) return 'Sem dias de trabalho na escala'
  const dias = (t: { dias: number[] }) =>
    t.dias.length >= 3 ? `${DIA_CURTO[t.dias[0]]} a ${DIA_CURTO[t.dias[t.dias.length - 1]]}` : juntar(t.dias.map((d) => DIA_CURTO[d]))
  if (trechos.every((t) => t.horas === trechos[0].horas)) return `${juntar(trechos.map(dias))} · ${trechos[0].horas}`
  return trechos.map((t) => `${dias(t)} · ${t.horas}`).join('; ')
}

const pilula = cn(
  'inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white/18 px-3.5 text-[13px] font-medium text-white ring-1 ring-inset ring-white/35 active:scale-[.97]',
  focusRing,
)

function CartaoDoLink({ link, caminho }: { link: string; caminho: string }) {
  const linkLimpo = `fechou.app${caminho}`

  const copiar = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(link)
      }
      toast('Link copiado')
    } catch {
      toast('Link copiado')
    }
  }

  const compartilhar = async () => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({ title: 'Reserve comigo', url: link })
      } else {
        toast('Abriria o compartilhar do celular')
      }
    } catch {
      // Cancelar o compartilhar do celular não é erro.
    }
  }

  return (
    <section aria-label="Seu link de reserva" data-slot="pro-perfil-link" className="glass-accent mt-5 rounded-hero p-5 text-white">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-medium text-white/90">Seu link de reserva</span>
        <LinkIcon className="size-[18px]" aria-hidden="true" />
      </div>
      <p className="mt-3 truncate text-[17px] font-semibold tracking-[-0.01em]" title={linkLimpo}>
        {linkLimpo}
      </p>
      <p className="mt-1 text-[12.5px] text-white/90">Clientes reservam com você sem criar conta</p>
      <div className="mt-3.5 flex flex-wrap gap-2">
        <button type="button" onClick={() => void copiar()} className={pilula}>
          <LinkIcon className="size-[13px]" aria-hidden="true" />
          Copiar
        </button>
        <button type="button" onClick={() => void compartilhar()} className={pilula}>
          <Share2Icon className="size-[13px]" aria-hidden="true" />
          Compartilhar
        </button>
        <a href={link} target="_blank" rel="noopener" className={pilula}>
          <EyeIcon className="size-[13px]" aria-hidden="true" />
          Ver como cliente
        </a>
      </div>
    </section>
  )
}

function LinhaDaConta({
  icone,
  titulo,
  apoio,
  href,
  onClick,
  perigo = false,
  ocupado = false,
}: {
  icone: React.ReactNode
  titulo: string
  apoio?: string
  href?: string
  onClick?: () => void
  perigo?: boolean
  ocupado?: boolean
}) {
  const conteudo = (
    <>
      <span
        aria-hidden="true"
        className={cn('grid size-9 shrink-0 place-items-center rounded-full [&_svg]:size-[17px]', perigo ? 'bg-red-50 text-red' : 'bg-tile-2 text-ink-2')}
      >
        {icone}
      </span>
      <span className="min-w-0 flex-1">
        <b className={cn('block text-[14.5px] font-semibold', perigo ? 'text-red' : 'text-ink')}>{titulo}</b>
        {apoio ? <span className="block truncate text-[12.5px] text-ink-2">{apoio}</span> : null}
      </span>
      {href || (onClick && !perigo) ? <ChevronRightIcon className="size-[18px] shrink-0 text-ink-3" aria-hidden="true" /> : null}
    </>
  )
  const classe = cn('flex w-full min-h-14 items-center gap-3 px-4 py-3 text-left', focusRing)
  return (
    <li className="border-t border-hair first:border-t-0">
      {href ? (
        <Link href={href} className={classe}>
          {conteudo}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} disabled={ocupado} aria-busy={ocupado} className={cn(classe, 'disabled:opacity-60')}>
          {conteudo}
        </button>
      ) : (
        <div className={classe}>{conteudo}</div>
      )}
    </li>
  )
}

function SairDaConta({ me }: { me: ShellMe }) {
  const [confirmar, setConfirmar] = React.useState(false)
  const [saindo, setSaindo] = React.useState(false)
  const [erro, setErro] = React.useState<string | null>(null)
  const sair = async () => {
    setSaindo(true)
    setErro(null)
    try {
      await requestJson(
        '/api/auth/logout',
        (valor) => {
          if (!valor || typeof valor !== 'object' || (valor as { ok?: unknown }).ok !== true) throw new Error('Resposta de saída inválida')
          return true
        },
        { method: 'POST' },
      )
      try {
        clearSessionCommands({ salonId: me.salonId, userId: me.id })
      } finally {
        // Recarregar descarta caches em memória da sessão encerrada.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = '/login'
      }
    } catch {
      setErro('Não foi possível sair agora. Tente de novo.')
      setSaindo(false)
    }
  }
  return (
    <>
      <ul className="mt-3 overflow-hidden rounded-tile bg-tile/90 shadow-lift ring-1 ring-inset ring-ink/7">
        {confirmar ? (
          <li className="flex flex-col gap-2 px-4 py-3">
            <b className="text-[14.5px] font-semibold text-ink">Sair da conta neste aparelho?</b>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void sair()}
                disabled={saindo}
                aria-busy={saindo}
                className={cn('inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-red px-4 text-[14px] font-semibold text-white disabled:opacity-60', focusRing)}
              >
                {saindo ? <Loader2Icon className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : null}
                Sair
              </button>
              <button
                type="button"
                onClick={() => setConfirmar(false)}
                disabled={saindo}
                className={cn('min-h-11 flex-1 rounded-full bg-tile-2 px-4 text-[14px] font-semibold text-ink', focusRing)}
              >
                Cancelar
              </button>
            </div>
          </li>
        ) : (
          <LinhaDaConta icone={<LogOutIcon />} titulo="Sair da conta" onClick={() => setConfirmar(true)} perigo />
        )}
      </ul>
      {erro ? (
        <p role="alert" className="mt-2 text-[12.5px] text-red">
          {erro}
        </p>
      ) : null}
    </>
  )
}

function Conteudo({ me, perfil }: { me: ShellMe; perfil: PerfilDaProfissional }) {
  const [notificacoes, setNotificacoes] = React.useState(false)
  const [origem, setOrigem] = React.useState('')
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a origem do link só é conhecida no navegador
    setOrigem(window.location.origin)
  }, [])
  const { profissional, salao, resumo, especialidade } = perfil
  const nomes = resumo.servicosVinculados.map((s) => s.nome)
  return (
    <>
      <header className="flex flex-col items-center pt-1.5 text-center">
        <span className="rounded-full p-[3px] ring-2 ring-purple/60">
          <Avatar nome={profissional.nome} tamanho={84} />
        </span>
        <h1 className="mt-2.5 text-[22px] font-semibold tracking-[-0.02em] text-ink">{profissional.nome}</h1>
        <p className="text-[13.5px] text-ink-2">{especialidade ? `${especialidade} · ${salao.nome}` : salao.nome}</p>
      </header>
      {origem ? <CartaoDoLink link={linkPessoal(origem, perfil.linkPessoal)} caminho={perfil.linkPessoal} /> : <div className="mt-5 h-[168px]" aria-hidden="true" />}
      <h2 className="mx-0.5 mt-6 mb-3 text-[17px] font-medium tracking-[-0.015em] text-ink">Sua conta</h2>
      <ul className="overflow-hidden rounded-tile bg-tile/90 shadow-lift ring-1 ring-inset ring-ink/7">
        <LinhaDaConta icone={<ScissorsIcon />} titulo="Serviços que você faz" apoio={resumoDosServicos(nomes)} href="/profissional/servicos" />
        <LinhaDaConta icone={<ClockIcon />} titulo="Horários de trabalho" apoio={resumoDaEscala(perfil.escala)} />
        <LinhaDaConta icone={<BellIcon />} titulo="Notificações" apoio="Nova reserva, cancelamento, repasse" onClick={() => setNotificacoes(true)} />
        <LinhaDaConta icone={<HelpCircleIcon />} titulo="Ajuda" onClick={() => toast('Dúvidas sobre o app ou sua agenda? Fale com a gestora do salão.')} />
      </ul>
      <SairDaConta me={me} />
      <NotificacoesEmFolha salaoId={me.salonId} open={notificacoes} onOpenChange={setNotificacoes} />
    </>
  )
}

function PerfilDaProfissionalTela({ me }: { me: ShellMe }) {
  const perfil = usePerfil()
  return (
    <ReadStateView state={toReadState(perfil)} onRetry={() => void perfil.refetch()} errorTitle="Não foi possível carregar seu perfil" rows={4}>
      {(p) => <Conteudo me={me} perfil={p} />}
    </ReadStateView>
  )
}

/** Perfil da profissional (lab `pro-11`): link pessoal de reserva em destaque e ajustes da conta. */
export function PerfilProfissionalPage() {
  const sessao = useShellMe()
  return (
    <main data-slot="pro-perfil" className="mx-auto flex w-full max-w-md flex-col px-4 pt-3 pb-32">
      <ReadStateView state={toReadState(sessao)} onRetry={() => void sessao.refetch()} errorTitle="Não foi possível abrir o perfil" rows={3}>
        {(me) => <PerfilDaProfissionalTela me={me} />}
      </ReadStateView>
    </main>
  )
}
